"""Admin sales analytics: /api/admin/analytics/{summary,products,insights,forecast,export}.

The analytics aggregate the whole store, while the shared test database keeps the
orders, users and audit entries of every other test. So the data tests run inside
one outer transaction (the `iso` fixture, as in test_recommendations.py): the app
gets a session bound to it, every existing product is deactivated, and everything
is rolled back at the end (a rollback is not a DELETE, so append-only audit_logs
is fine). On top of that they use a period in 2020, long before any other test's
data, so orders, registrations and audit entries of other tests never fall into it.
"""

import csv
import io
import random
import secrets
import uuid
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from types import SimpleNamespace

import pytest
from sqlalchemy import delete, func, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

import app.database as app_database
import seed
import seed_demo_history
from app.auth import create_access_token
from app.database import get_db
from app.main import app
from app.models import AuditLog, Category, Order, OrderItem, Product, User
from app.services import analytics_forecast, analytics_rules, tracking_service
from app.services.sales_analytics_service import csv_safe
from helpers import SHIPPING_ADDRESS, bearer, error_code, unique_email

BASE = "/api/admin/analytics"

# The analysed period (30 days) and its previous period (30 days before it)
FIRST = date(2020, 3, 1)
LAST = date(2020, 3, 30)
PERIOD = {"from": FIRST.isoformat(), "to": LAST.isoformat()}
START = datetime(2020, 3, 1, tzinfo=timezone.utc)
END = datetime(2020, 3, 31, tzinfo=timezone.utc)  # exclusive
# Products of the tests exist long before the period
OLD = datetime(2019, 6, 1, tzinfo=timezone.utc)


def at(day: date, hour: int = 12, minute: int = 0, second: int = 0) -> datetime:
    return datetime(day.year, day.month, day.day, hour, minute, second, tzinfo=timezone.utc)


class World:
    """Builder for products, users, orders and audit entries in the isolated transaction."""

    def __init__(self, session: Session):
        self.session = session
        self._admin: User | None = None

    def category(self, slug: str) -> Category:
        return self.session.query(Category).filter_by(slug=slug).one()

    def product(
        self,
        price: str = "100.00",
        cost: str | None = None,
        *,
        title: str | None = None,
        title_i18n: dict | None = None,
        category: str = "home",
        seller: str | None = None,
        is_active: bool = True,
        created_at: datetime = OLD,
    ) -> Product:
        product = Product(
            category_id=self.category(category).id,
            title=title or f"An product {uuid.uuid4().hex[:10]}",
            title_i18n=title_i18n,
            description="Created by analytics tests",
            price=Decimal(price),
            cost_price=Decimal(cost) if cost is not None else None,
            seller=seller,
            is_active=is_active,
            created_at=created_at,
        )
        self.session.add(product)
        self.session.commit()
        return product

    def user(self, created_at: datetime = OLD, role: str = "client") -> User:
        user = User(
            email=unique_email("an"), password_hash="x", role=role, created_at=created_at
        )
        self.session.add(user)
        self.session.commit()
        return user

    def order(
        self,
        user: User,
        lines: list[tuple],
        created_at: datetime,
    ) -> Order:
        # A line is (product, quantity) or (product, quantity, price_at_purchase)
        lines = [(line[0], line[1], Decimal(line[2]) if len(line) > 2 else line[0].price) for line in lines]
        order = Order(
            user_id=user.id,
            tracking_number="DS-" + secrets.token_hex(5).upper(),
            idempotency_key=uuid.uuid4().hex,
            total_price=sum((price * qty for _, qty, price in lines), Decimal("0")),
            shipping_address=SHIPPING_ADDRESS,
            created_at=created_at,
        )
        self.session.add(order)
        self.session.flush()
        for product, quantity, price in lines:
            self.session.add(
                OrderItem(
                    order_id=order.id,
                    product_id=product.id,
                    quantity=quantity,
                    price_at_purchase=price,
                )
            )
        self.session.commit()
        return order

    def audit(self, action: str, details: dict, created_at: datetime) -> None:
        self.session.add(
            AuditLog(
                action=action,
                entity_type="user",
                details=details,
                created_at=created_at,
            )
        )
        self.session.commit()

    @property
    def admin_headers(self) -> dict[str, str]:
        if self._admin is None:
            self._admin = self.user(role="admin")
        return bearer(create_access_token(self._admin))


@pytest.fixture
def iso(client):
    connection = app_database.engine.connect()
    outer = connection.begin()
    # commit()/rollback() in the app only touch a savepoint of the outer transaction
    session = Session(bind=connection, join_transaction_mode="create_savepoint")

    def override_get_db():
        yield session

    app.dependency_overrides[get_db] = override_get_db
    try:
        session.execute(update(Product).values(is_active=False))
        session.commit()
        yield World(session)
    finally:
        app.dependency_overrides.pop(get_db, None)
        session.close()
        outer.rollback()
        connection.close()


def get(client, world: World, path: str, lang: str | None = None, **params):
    headers = dict(world.admin_headers)
    if lang:
        headers["Accept-Language"] = lang
    response = client.get(f"{BASE}/{path}", params=params, headers=headers)
    assert response.status_code == 200, response.text
    return response.json()


def by_id(items: list[dict], product: Product) -> dict:
    return next(item for item in items if item["product_id"] == str(product.id))


# --- RBAC ---

ENDPOINTS = [
    "summary",
    "products",
    "insights",
    "forecast",
    "export?type=daily",
]


@pytest.mark.parametrize("path", ENDPOINTS)
def test_guest_gets_401(client, path):
    response = client.get(f"{BASE}/{path}")
    assert response.status_code == 401
    assert error_code(response) == "UNAUTHORIZED"


@pytest.mark.parametrize("path", ENDPOINTS)
def test_client_gets_403(client, auth_headers, path):
    response = client.get(f"{BASE}/{path}", headers=auth_headers)
    assert response.status_code == 403
    assert error_code(response) == "FORBIDDEN"


@pytest.mark.parametrize("path", ENDPOINTS)
def test_admin_gets_200(client, admin_user, path):
    response = client.get(f"{BASE}/{path}", headers=admin_user["headers"])
    assert response.status_code == 200, response.text


def test_guest_with_bad_parameters_still_gets_401(client):
    response = client.get(f"{BASE}/summary", params={"from": "2020-02-01", "to": "2020-01-01"})
    assert response.status_code == 401


# --- Period ---


def test_default_period_is_the_last_30_days_and_the_previous_one(client, admin_user):
    body = client.get(f"{BASE}/summary", headers=admin_user["headers"]).json()
    today = datetime.now(timezone.utc).date()
    assert body["period"] == {
        "from": (today - timedelta(days=29)).isoformat(),
        "to": today.isoformat(),
        "days": 30,
    }
    assert body["previous_period"] == {
        "from": (today - timedelta(days=59)).isoformat(),
        "to": (today - timedelta(days=30)).isoformat(),
        "days": 30,
    }
    assert len(body["daily"]) == 30


@pytest.mark.parametrize(
    "params, code",
    [
        ({"from": "2020-03-02", "to": "2020-03-01"}, "INVALID_DATE_RANGE"),
        ({"from": "2019-01-01", "to": "2020-01-01"}, "DATE_RANGE_TOO_LONG"),
        ({"from": "not-a-date"}, "VALIDATION_ERROR"),
    ],
)
def test_bad_period_is_rejected(client, admin_user, params, code):
    response = client.get(f"{BASE}/summary", params=params, headers=admin_user["headers"])
    assert response.status_code == 422
    assert error_code(response) == code


def test_365_days_is_the_longest_period(client, admin_user):
    params = {"from": "2019-01-01", "to": "2019-12-31"}
    response = client.get(f"{BASE}/summary", params=params, headers=admin_user["headers"])
    assert response.status_code == 200
    assert response.json()["period"]["days"] == 365
    assert response.json()["previous_period"] == {"from": "2018-01-01", "to": "2018-12-31", "days": 365}


# --- Summary on a small fixed data set ---


@pytest.fixture
def shop(iso):
    """A, B and C with known sales around the period boundaries.

    Current period (2020-03-01 .. 2020-03-30):
      o1  u1  2020-03-01 00:00:00  A x2 @100, B x1 @50     = 250
      o2  u2  2020-03-05           A x1 @90 (old price)    =  90
      o3  u1  2020-03-30 23:59:59  B x3 @50                = 150
    Previous period: o4 u2 2020-02-15 A x1 @100 = 100
    Outside: 2020-03-31 00:00:00 (end, excluded) and 2020-01-30 (before previous).
    A: cost 60, seller S1, home. B: no cost, no seller, electronics.
    C: cost 150, never sold. D: inactive, sold once.
    """
    w = iso
    a = w.product("100.00", "60.00", title="Alpha", seller="S1", category="home")
    b = w.product("50.00", None, title="Beta", category="electronics")
    c = w.product("200.00", "150.00", title="Gamma", category="home")
    d = w.product("10.00", "5.00", title="Delta", category="clothing", is_active=False)
    # Created after the period: not part of it
    w.product("10.00", "5.00", title="Late", created_at=END + timedelta(days=3))
    u1 = w.user(created_at=at(date(2020, 3, 10)))
    u2 = w.user(created_at=at(date(2020, 2, 10)))
    w.order(u1, [(a, 2), (b, 1)], START)
    w.order(u2, [(a, 1, "90.00")], at(date(2020, 3, 5)))
    w.order(u1, [(b, 3)], END - timedelta(seconds=1))
    w.order(u2, [(a, 1)], at(date(2020, 2, 15)))
    w.order(u2, [(d, 1)], at(date(2020, 3, 7)))
    w.order(u1, [(a, 5), (c, 1)], END)
    w.order(u1, [(c, 1)], at(date(2020, 1, 30)))
    return w, {"a": a, "b": b, "c": c, "d": d, "u1": u1, "u2": u2}


def test_summary_kpis_and_previous_period(client, shop):
    w, _ = shop
    body = get(client, w, "summary", **PERIOD)
    current, previous = body["kpis"]["current"], body["kpis"]["previous"]
    # 250 + 90 + 150 + 10 (inactive Delta still counts as revenue)
    assert current == {
        "orders": 4,
        "revenue": 500.0,
        "units": 8,
        "average_order_value": 125.0,
        "unique_buyers": 2,
        "new_users": 1,
        # Alpha: 2 x (100 - 60) + 1 x (90 - 60); Delta: 1 x (10 - 5); Beta has no cost
        "profit": 115.0,
        # (200 + 90 + 10) of 500
        "profit_coverage_pct": 60.0,
    }
    assert previous == {
        "orders": 1,
        "revenue": 100.0,
        "units": 1,
        "average_order_value": 100.0,
        "unique_buyers": 1,
        "new_users": 1,
        "profit": 40.0,
        "profit_coverage_pct": 100.0,
    }
    change = body["kpis"]["change_pct"]
    assert change["orders"] == 300.0
    assert change["revenue"] == 400.0
    assert change["units"] == 700.0
    assert change["new_users"] == 0.0
    assert change["average_order_value"] == 25.0


def test_summary_daily_series_has_every_day_with_zeros(client, shop):
    w, _ = shop
    daily = get(client, w, "summary", **PERIOD)["daily"]
    assert [d["date"] for d in daily] == [
        (FIRST + timedelta(days=i)).isoformat() for i in range(30)
    ]
    by_date = {d["date"]: d for d in daily}
    assert by_date["2020-03-01"] == {"date": "2020-03-01", "orders": 1, "units": 3, "revenue": 250.0}
    assert by_date["2020-03-30"] == {"date": "2020-03-30", "orders": 1, "units": 3, "revenue": 150.0}
    assert by_date["2020-03-02"] == {"date": "2020-03-02", "orders": 0, "units": 0, "revenue": 0.0}
    assert sum(d["revenue"] for d in daily) == 500.0


def test_summary_categories_and_sellers(client, shop):
    w, _ = shop
    body = get(client, w, "summary", **PERIOD)
    categories = {c["slug"]: c for c in body["categories"]}
    # Every category is listed, also without sales
    assert set(categories) >= {"home", "electronics", "clothing", "accessories"}
    assert categories["home"]["units"] == 3
    assert categories["home"]["revenue"] == 290.0
    assert categories["home"]["share_pct"] == 58.0
    assert categories["electronics"]["revenue"] == 200.0
    assert categories["accessories"]["revenue"] == 0.0
    assert body["categories"][0]["slug"] == "home"
    sellers = {s["seller"]: s for s in body["sellers"]}
    assert sellers["S1"] == {"seller": "S1", "units": 3, "revenue": 290.0, "share_pct": 58.0}
    assert sellers[None]["revenue"] == 210.0


def test_summary_extras_come_from_the_audit_log(client, iso):
    w = iso
    inside = at(date(2020, 3, 3))
    for _ in range(2):
        w.audit("DP_PACK_PURCHASED", {"price_eur": "2.00", "dp_amount": "1000.00"}, inside)
    w.audit("AD_REWARD_GRANTED", {"dp_amount": "1000.00"}, inside)
    # One theme bought with the test card, one older purchase paid in DP
    w.audit("THEME_PURCHASED", {"theme": "winter", "price_eur": "5.00", "currency": "EUR"}, inside)
    w.audit("THEME_PURCHASED", {"theme": "winter", "price_dp": "1500.00"}, inside)
    # Outside the period
    w.audit("DP_PACK_PURCHASED", {"price_eur": "2.00", "dp_amount": "1000.00"}, END)
    extras = get(client, w, "summary", **PERIOD)["extras"]
    assert extras == {
        "dp_packs_purchased": 2,
        "dp_packs_revenue_eur": 4.0,
        "dp_packs_dp": 2000.0,
        "ad_rewards_granted": 1,
        "ad_rewards_dp": 1000.0,
        "themes_purchased": 2,
        "themes_revenue_eur": 5.0,
        "themes_dp_spent": 1500.0,
    }


def test_responses_have_no_emails(client, shop):
    w, refs = shop
    for path in ("summary", "products", "insights"):
        text = client.get(f"{BASE}/{path}", params=PERIOD, headers=w.admin_headers).text
        assert "@" not in text
        assert refs["u1"].email not in text
        assert str(refs["u1"].id) not in text
    forecast = client.get(f"{BASE}/forecast", params={"to": "2020-03-30"}, headers=w.admin_headers)
    assert "@" not in forecast.text


# --- Products ---


def test_products_numbers(client, shop):
    w, refs = shop
    body = get(client, w, "products", **PERIOD)
    items = body["items"]
    # Active products created before the end of the period, also without sales
    assert {i["title"] for i in items} == {"Alpha", "Beta", "Gamma"}
    assert body["total"] == 3
    assert body["total_revenue"] == 500.0

    alpha = by_id(items, refs["a"])
    assert alpha["units"] == 3
    assert alpha["revenue"] == 290.0
    assert alpha["orders"] == 2
    assert alpha["previous_units"] == 1
    assert alpha["units_growth_pct"] == 200.0
    assert alpha["profit"] == 110.0
    assert alpha["margin_pct"] == 37.9
    assert alpha["revenue_share_pct"] == 58.0
    assert alpha["last_sold_at"].startswith("2020-03-05")
    assert alpha["cost_price"] == 60.0
    assert alpha["category"]["slug"] == "home"
    assert alpha["seller"] == "S1"
    # Counted to the end of the past period: 2019-06-01 .. 2020-03-31
    assert alpha["days_since_created"] == 304

    beta = by_id(items, refs["b"])
    assert beta["units"] == 4
    assert beta["previous_units"] == 0
    assert beta["units_growth_pct"] is None
    assert beta["profit"] is None
    assert beta["margin_pct"] is None

    gamma = by_id(items, refs["c"])
    assert gamma["units"] == 0
    assert gamma["revenue"] == 0.0
    assert gamma["profit"] == 0.0
    # No sales: the margin of the list price
    assert gamma["margin_pct"] == 25.0
    # The sale of 2020-01-30 is before the previous period, but it is the last sale
    assert gamma["previous_units"] == 0
    assert gamma["last_sold_at"].startswith("2020-01-30")
    assert gamma["days_since_last_sale"] == 60
    assert gamma["abc_class"] == "C"


def test_products_include_inactive_and_category_filter(client, shop):
    w, refs = shop
    body = get(client, w, "products", include_inactive="true", **PERIOD)
    delta = by_id(body["items"], refs["d"])
    assert delta["is_active"] is False
    assert delta["units"] == 1
    assert body["total"] == 4

    home = w.category("home")
    body = get(client, w, "products", category_id=home.id, **PERIOD)
    assert {i["title"] for i in body["items"]} == {"Alpha", "Gamma"}
    assert body["total_revenue"] == 290.0
    assert by_id(body["items"], refs["a"])["revenue_share_pct"] == 100.0


def test_products_unknown_category_is_400(client, iso):
    response = client.get(
        f"{BASE}/products", params={"category_id": 999999}, headers=iso.admin_headers
    )
    assert response.status_code == 400
    assert error_code(response) == "CATEGORY_NOT_FOUND"


def test_products_sorting_and_limit(client, shop):
    w, _ = shop
    titles = lambda body: [i["title"] for i in body["items"]]  # noqa: E731
    assert titles(get(client, w, "products", sort="units", **PERIOD)) == ["Beta", "Alpha", "Gamma"]
    assert titles(get(client, w, "products", sort="units", order="asc", **PERIOD)) == ["Gamma", "Alpha", "Beta"]
    # Products without a value (Beta: no cost) always go last
    assert titles(get(client, w, "products", sort="profit", **PERIOD)) == ["Alpha", "Gamma", "Beta"]
    assert titles(get(client, w, "products", sort="profit", order="asc", **PERIOD)) == ["Gamma", "Alpha", "Beta"]
    assert titles(get(client, w, "products", sort="growth", **PERIOD))[-1] in {"Beta", "Gamma"}
    body = get(client, w, "products", sort="revenue", limit=1, **PERIOD)
    assert titles(body) == ["Alpha"]
    assert body["total"] == 3


def test_products_bad_sort_is_422(client, iso):
    response = client.get(f"{BASE}/products", params={"sort": "price"}, headers=iso.admin_headers)
    assert response.status_code == 422


def test_abc_classes(client, iso):
    w = iso
    user = w.user()
    # Revenue shares 50, 30, 10, 6, 4 %: accumulated before each 0, 50, 80, 90, 96
    revenues = [50, 30, 10, 6, 4]
    products = [w.product("1.00", "0.50", title=f"P{r}") for r in revenues]
    for product, units in zip(products, revenues):
        w.order(user, [(product, units)], at(date(2020, 3, 10)))
    zero = w.product("1.00", title="Zero")
    items = get(client, w, "products", **PERIOD)["items"]
    classes = [by_id(items, p)["abc_class"] for p in products]
    assert classes == ["A", "A", "B", "B", "C"]
    assert by_id(items, zero)["abc_class"] == "C"


def test_product_titles_are_localized(client, iso):
    w = iso
    product = w.product(
        title="Кружка",
        title_i18n={"en": "Mug", "pl": "Kubek", "uk": "Кружка"},
    )
    for lang, title in (("en", "Mug"), ("pl", "Kubek"), ("uk", "Кружка"), ("de", "Mug")):
        items = get(client, w, "products", lang=lang, **PERIOD)["items"]
        assert by_id(items, product)["title"] == title
        category = by_id(items, product)["category"]["name"]
        assert category == {"en": "Home", "pl": "Dom", "uk": "Дім", "de": "Home"}[lang]


# --- Insights ---


def baseline(w: World, count: int = 10) -> list[Product]:
    """`count` quiet products: 10 units now and before, 30 % margin, spread over the
    categories. They trigger none of the rules and give 10 orders."""
    user = w.user()
    slugs = ["home", "electronics", "clothing", "accessories"]
    products = []
    for i in range(count):
        product = w.product("100.00", "70.00", title=f"Base {i:02d}", category=slugs[i % 4])
        w.order(user, [(product, 10)], at(date(2020, 3, 10)))
        w.order(user, [(product, 10)], at(date(2020, 2, 10)))
        products.append(product)
    return products


def sell(w: World, product: Product, current: int, previous: int = 0) -> None:
    user = w.user()
    if current:
        w.order(user, [(product, current)], at(date(2020, 3, 12)))
    if previous:
        w.order(user, [(product, previous)], at(date(2020, 2, 12)))


def insights(client, w: World, lang: str | None = None) -> dict:
    return get(client, w, "insights", lang=lang, **PERIOD)


def codes_for(body: dict, product: Product | None = None) -> set[str]:
    return {
        i["code"]
        for i in body["insights"]
        if product is None or i["product_id"] == str(product.id)
    }


def test_baseline_gives_no_advice(client, iso):
    baseline(iso)
    body = insights(client, iso)
    assert body["status"] == "OK"
    assert body["orders"] == 10
    assert body["insights"] == []


def test_insufficient_data_below_10_orders(client, iso):
    baseline(iso, count=9)
    body = insights(client, iso)
    assert body["status"] == "INSUFFICIENT_DATA"
    assert body["insights"] == [
        {
            "code": "INSUFFICIENT_DATA",
            "severity": "info",
            "product_id": None,
            "title": None,
            "metrics": {"orders": 9},
            "params": {"min_orders": 10},
        }
    ]


def test_restock_bestseller(client, iso):
    baseline(iso)
    star = iso.product(title="Star")
    sell(iso, star, current=40, previous=20)
    body = insights(client, iso)
    advice = next(i for i in body["insights"] if i["code"] == "RESTOCK_BESTSELLER")
    assert advice["product_id"] == str(star.id)
    assert advice["severity"] == "success"
    assert advice["title"] == "Star"
    assert advice["metrics"]["units"] == 40
    assert advice["metrics"]["units_growth_pct"] == 100.0
    assert advice["params"] == {"top_pct": 20.0, "min_growth_pct": 20.0}


@pytest.mark.parametrize(
    "current, previous",
    [
        (22, 20),  # top seller, but only +10 %
        (6, 2),  # +200 %, but not in the top 20 %
    ],
)
def test_restock_bestseller_does_not_fire(client, iso, current, previous):
    baseline(iso)
    product = iso.product()
    sell(iso, product, current, previous)
    assert "RESTOCK_BESTSELLER" not in codes_for(insights(client, iso), product)


def test_declining(client, iso):
    baseline(iso)
    product = iso.product()
    sell(iso, product, current=3, previous=10)
    advice = next(i for i in insights(client, iso)["insights"] if i["code"] == "DECLINING")
    assert advice["product_id"] == str(product.id)
    assert advice["severity"] == "warning"
    assert advice["metrics"]["units_growth_pct"] == -70.0
    assert advice["params"] == {"min_drop_pct": 30.0, "min_previous_units": 5}


@pytest.mark.parametrize(
    "current, previous",
    [
        (8, 10),  # -20 %: not enough of a drop
        (0, 4),  # -100 %, but fewer than 5 units before
    ],
)
def test_declining_does_not_fire(client, iso, current, previous):
    baseline(iso)
    product = iso.product()
    sell(iso, product, current, previous)
    assert "DECLINING" not in codes_for(insights(client, iso), product)


def test_no_sales(client, iso):
    baseline(iso)
    never = iso.product(title="Never", created_at=END - timedelta(days=60))
    # Last sale 40 days before the end of the period
    stale = iso.product(title="Stale")
    iso.order(iso.user(), [(stale, 1)], END - timedelta(days=40))
    body = insights(client, iso)
    advice = {i["product_id"]: i for i in body["insights"] if i["code"] == "NO_SALES"}
    assert set(advice) == {str(never.id), str(stale.id)}
    assert advice[str(never.id)]["metrics"]["never_sold"] is True
    assert advice[str(never.id)]["metrics"]["days_since_created"] == 60
    assert advice[str(stale.id)]["metrics"]["days_since_last_sale"] == 40
    assert advice[str(stale.id)]["params"] == {"no_sales_days": 30, "min_age_days": 30}


def test_no_sales_does_not_fire(client, iso):
    baseline(iso)
    young = iso.product(created_at=END - timedelta(days=20))
    recent = iso.product()
    iso.order(iso.user(), [(recent, 1)], END - timedelta(days=45))
    iso.order(iso.user(), [(recent, 1)], END - timedelta(days=10))
    inactive = iso.product(is_active=False)
    body = insights(client, iso)
    for product in (young, recent, inactive):
        assert "NO_SALES" not in codes_for(body, product)


def test_low_margin_high_volume(client, iso):
    baseline(iso)
    product = iso.product("100.00", "95.00")
    sell(iso, product, current=40)
    advice = next(i for i in insights(client, iso)["insights"] if i["code"] == "LOW_MARGIN_HIGH_VOLUME")
    assert advice["product_id"] == str(product.id)
    assert advice["metrics"]["margin_pct"] == 5.0


@pytest.mark.parametrize(
    "cost, units",
    [
        ("85.00", 40),  # 15 % margin
        ("95.00", 1),  # 5 % margin, but sells little
        (None, 40),  # no cost: margin unknown
    ],
)
def test_low_margin_high_volume_does_not_fire(client, iso, cost, units):
    baseline(iso)
    product = iso.product("100.00", cost)
    sell(iso, product, current=units)
    assert "LOW_MARGIN_HIGH_VOLUME" not in codes_for(insights(client, iso), product)


def test_high_margin_low_volume(client, iso):
    baseline(iso)
    product = iso.product("100.00", "50.00")
    sell(iso, product, current=1)
    advice = next(i for i in insights(client, iso)["insights"] if i["code"] == "HIGH_MARGIN_LOW_VOLUME")
    assert advice["product_id"] == str(product.id)
    assert advice["severity"] == "info"
    assert advice["metrics"]["margin_pct"] == 50.0


@pytest.mark.parametrize("cost, units", [("50.00", 40), ("65.00", 1)])
def test_high_margin_low_volume_does_not_fire(client, iso, cost, units):
    baseline(iso)
    product = iso.product("100.00", cost)
    sell(iso, product, current=units)
    assert "HIGH_MARGIN_LOW_VOLUME" not in codes_for(insights(client, iso), product)


def test_category_dominance(client, iso):
    baseline(iso)
    # Baseline: 1000 DP per category slot; this adds 8000 DP to electronics
    sell(iso, iso.product("1000.00", "700.00", category="electronics"), current=8)
    body = insights(client, iso, lang="uk")
    advice = next(i for i in body["insights"] if i["code"] == "CATEGORY_DOMINANCE")
    electronics = iso.category("electronics")
    assert advice["product_id"] is None
    assert advice["title"] == "Електроніка"
    assert advice["params"]["category_id"] == electronics.id
    # (3 x 1000 + 8000) of 18 000
    assert advice["metrics"]["share_pct"] == 61.1


def test_category_dominance_does_not_fire(client, iso):
    baseline(iso)
    sell(iso, iso.product("1000.00", "700.00", category="electronics"), current=4)
    assert "CATEGORY_DOMINANCE" not in codes_for(insights(client, iso))


def test_missing_cost(client, iso):
    baseline(iso)
    product = iso.product("100.00", None)
    sell(iso, product, current=10)
    advice = next(i for i in insights(client, iso)["insights"] if i["code"] == "MISSING_COST")
    assert advice["product_id"] is None
    assert advice["params"]["product_ids"] == [str(product.id)]
    assert advice["metrics"]["products_count"] == 1
    assert advice["metrics"]["revenue_share_pct"] == 9.1


def test_insights_are_sorted_by_severity(client, iso):
    baseline(iso)
    star = iso.product(title="Star")  # no cost: MISSING_COST (info)
    sell(iso, star, current=40, previous=20)  # RESTOCK_BESTSELLER (success)
    iso.product("100.00", "90.00", title="Dust")  # NO_SALES (warning)
    codes = [i["code"] for i in insights(client, iso)["insights"]]
    assert codes == ["NO_SALES", "RESTOCK_BESTSELLER", "MISSING_COST"]


def test_insights_are_capped_at_20(client, iso):
    baseline(iso)
    star = iso.product("100.00", "60.00", title="Star")
    sell(iso, star, current=40, previous=20)
    for i in range(20):
        iso.product("100.00", "90.00", title=f"Dust {i:02d}")
    body = insights(client, iso)
    # 20 x NO_SALES (warning) + RESTOCK_BESTSELLER (success)
    assert body["total"] == 21
    assert len(body["insights"]) == analytics_rules.MAX_INSIGHTS
    assert {i["code"] for i in body["insights"]} == {"NO_SALES"}


# --- Forecast ---


def test_forecast_math_on_a_straight_line():
    days = [date(2020, 3, 2) + timedelta(days=i) for i in range(28)]
    values = [10 + 2 * t for t in range(28)]
    model = analytics_forecast.fit(values, [d.weekday() for d in days])
    assert model.slope == pytest.approx(2)
    assert model.residual_std == pytest.approx(0, abs=1e-9)
    future = [(days[-1] + timedelta(days=i + 1)).weekday() for i in range(7)]
    for step, (value, low, high) in enumerate(analytics_forecast.predict(model, future, 1.5)):
        assert value == pytest.approx(10 + 2 * (28 + step))
        assert low == pytest.approx(value) and high == pytest.approx(value)


def test_forecast_math_keeps_the_weekend_peak():
    # Monday first; Saturday and Sunday sell twice as much, no trend
    days = [date(2020, 3, 2) + timedelta(days=i) for i in range(28)]
    weekdays = [d.weekday() for d in days]
    values = [20.0 if w >= 5 else 10.0 for w in weekdays]
    model = analytics_forecast.fit(values, weekdays)
    forecast = analytics_forecast.predict(model, list(range(7)), 1.5)
    weekday_values = [forecast[w][0] for w in range(5)]
    weekend_values = [forecast[w][0] for w in (5, 6)]
    assert all(v == pytest.approx(10, abs=0.5) for v in weekday_values)
    assert all(v == pytest.approx(20, abs=0.5) for v in weekend_values)


def test_forecast_never_goes_below_zero():
    values = [30 - t for t in range(28)]
    model = analytics_forecast.fit(values, [t % 7 for t in range(28)])
    assert all(v >= 0 and low >= 0 for v, low, _ in analytics_forecast.predict(model, [t % 7 for t in range(60)], 1.5))


def test_forecast_endpoint_on_linear_history(client, iso):
    w = iso
    user = w.user()
    product = w.product("10.00", title="Linear")
    other = w.product("10.00", title="Other")
    last = date(2020, 3, 28)
    first = last - timedelta(days=27)
    for t in range(28):
        # Units 2, 3, ..., 29: one of them is "Other" every day
        w.order(user, [(product, t + 1), (other, 1)], at(first + timedelta(days=t)))
    body = get(client, w, "forecast", horizon=7, to=last.isoformat())
    assert body["status"] == "OK"
    assert body["method"] == "LINEAR_TREND_WEEKDAY_SEASONALITY"
    assert body["history_days"] == 28
    assert len(body["history"]) == 28
    assert body["history"][0] == {"date": first.isoformat(), "revenue": 20.0, "units": 2}
    assert len(body["forecast"]) == 7
    point = body["forecast"][0]
    assert point["date"] == "2020-03-29"
    assert point["units"] == pytest.approx(30, abs=0.5)
    assert point["revenue"] == pytest.approx(300, abs=5)
    assert point["units_low"] <= point["units"] <= point["units_high"]
    assert body["forecast"][6]["units"] == pytest.approx(36, abs=0.5)
    assert body["models"]["units"]["trend_per_day"] == pytest.approx(1, abs=0.01)
    assert body["totals"]["units"] == pytest.approx(sum(range(30, 37)), abs=2)

    top = body["top_products"]
    assert [p["title"] for p in top] == ["Linear", "Other"]
    linear_units = sum(range(1, 29))
    assert top[0]["units_history"] == linear_units
    # Shares of the 30-day forecast add up to the whole forecast
    expected_total = sum(range(30, 60))
    assert top[0]["expected_units"] + top[1]["expected_units"] == pytest.approx(expected_total, rel=0.02)
    assert top[0]["suggested_stock"] >= top[0]["expected_units"]


def test_forecast_insufficient_history(client, iso):
    w = iso
    user = w.user()
    product = w.product()
    last = date(2020, 3, 28)
    for t in range(10):
        w.order(user, [(product, 1)], at(last - timedelta(days=t)))
    body = get(client, w, "forecast", horizon=7, to=last.isoformat())
    assert body["status"] == "INSUFFICIENT_DATA"
    assert body["history_days"] == 10
    assert body["forecast"] == [] and body["top_products"] == []
    assert body["method"] == "LINEAR_TREND_WEEKDAY_SEASONALITY"


@pytest.mark.parametrize("horizon", [0, 10, 31])
def test_forecast_horizon_must_be_7_14_or_30(client, admin_user, horizon):
    response = client.get(
        f"{BASE}/forecast", params={"horizon": horizon}, headers=admin_user["headers"]
    )
    assert response.status_code == 422
    assert error_code(response) == "INVALID_HORIZON"


# --- CSV export ---


@pytest.mark.parametrize(
    "value, expected",
    [
        ("=SUM(A1:A9)", "'=SUM(A1:A9)"),
        ("+1+1", "'+1+1"),
        ("-2+3", "'-2+3"),
        ("@cmd", "'@cmd"),
        ("\tTab", "'\tTab"),
        ("Plain text", "Plain text"),
        ("a=b", "a=b"),
        (-12.5, -12.5),
        (7, 7),
    ],
)
def test_csv_safe(value, expected):
    assert csv_safe(value) == expected


def read_csv(response) -> list[list[str]]:
    assert response.content.startswith(b"\xef\xbb\xbf")
    text = response.content.decode("utf-8-sig")
    return list(csv.reader(io.StringIO(text)))


def test_export_products_csv(client, iso):
    w = iso
    evil = w.product("100.00", "60.00", title='=HYPERLINK("http://evil")', seller="@seller")
    cyrillic = w.product("50.00", title="Кружка")
    w.order(w.user(), [(evil, 2), (cyrillic, 1)], at(date(2020, 3, 3)))
    response = client.get(
        f"{BASE}/export",
        params={"type": "products", **PERIOD},
        headers=w.admin_headers,
    )
    assert response.status_code == 200
    assert response.headers["content-type"] == "text/csv; charset=utf-8"
    disposition = response.headers["content-disposition"]
    assert disposition == 'attachment; filename="analytics-products-2020-03-01_2020-03-30.csv"'
    rows = read_csv(response)
    header = rows[0]
    assert header[:4] == ["product_id", "title", "category", "seller"]
    data = {row[header.index("product_id")]: dict(zip(header, row)) for row in rows[1:]}
    evil_row = data[str(evil.id)]
    assert evil_row["title"] == "'=HYPERLINK(\"http://evil\")"
    assert evil_row["seller"] == "'@seller"
    assert evil_row["units"] == "2"
    assert evil_row["revenue"] == "200.0"
    assert data[str(cyrillic.id)]["title"] == "Кружка"
    assert data[str(cyrillic.id)]["cost_price"] == ""

    entry = w.session.scalars(
        select(AuditLog).where(AuditLog.action == "ANALYTICS_EXPORTED").order_by(AuditLog.id.desc())
    ).first()
    assert entry.entity_type == "analytics"
    assert entry.entity_id == "products"
    assert entry.details["rows"] == 2
    assert entry.details["from"] == "2020-03-01"
    assert entry.actor_user_id == w._admin.id


def test_export_daily_csv_and_negative_numbers_stay_numbers(client, iso):
    w = iso
    product = w.product("10.00")
    w.order(w.user(), [(product, 4)], at(date(2020, 3, 2)))
    response = client.get(
        f"{BASE}/export", params={"type": "daily", **PERIOD}, headers=w.admin_headers
    )
    rows = read_csv(response)
    assert rows[0] == ["date", "orders", "units", "revenue"]
    assert len(rows) == 31
    assert rows[2] == ["2020-03-02", "1", "4", "40.0"]

    # A falling product: the growth cell is a plain negative number
    w.order(w.user(), [(product, 8)], at(date(2020, 2, 2)))
    rows = read_csv(
        client.get(f"{BASE}/export", params={"type": "products", **PERIOD}, headers=w.admin_headers)
    )
    header = rows[0]
    assert rows[1][header.index("units_growth_pct")] == "-50.0"


def test_export_needs_a_known_type(client, admin_user):
    response = client.get(f"{BASE}/export", params={"type": "users"}, headers=admin_user["headers"])
    assert response.status_code == 422
    assert client.get(f"{BASE}/export", headers=admin_user["headers"]).status_code == 422


# --- cost_price ---


def test_cost_price_is_admin_only(client, admin_user, db_session):
    headers = admin_user["headers"]
    category = db_session.scalars(select(Category).where(Category.slug == "home")).one()
    created = client.post(
        "/api/admin/products",
        json={"title": "Cost lamp", "price": "100.00", "cost_price": "61.50", "category_id": category.id},
        headers=headers,
    )
    assert created.status_code == 201, created.text
    product_id = created.json()["id"]
    assert created.json()["cost_price"] == 61.5
    try:
        public = client.get(f"/api/products/{product_id}")
        assert public.status_code == 200
        assert "cost_price" not in public.json()
        listing = client.get("/api/products", params={"q": "Cost lamp"}).json()["items"]
        assert listing and all("cost_price" not in item for item in listing)
        admin_list = client.get("/api/admin/products", params={"q": "Cost lamp"}, headers=headers)
        assert admin_list.json()["items"][0]["cost_price"] == 61.5
    finally:
        client.delete(f"/api/admin/products/{product_id}", headers=headers)


def test_cost_price_update_is_audited_and_can_be_cleared(client, admin_user, db_session):
    headers = admin_user["headers"]
    category = db_session.scalars(select(Category).where(Category.slug == "home")).one()
    product_id = client.post(
        "/api/admin/products",
        json={"title": "Cost mug", "price": "40.00", "category_id": category.id},
        headers=headers,
    ).json()["id"]
    try:
        updated = client.patch(
            f"/api/admin/products/{product_id}", json={"cost_price": 25}, headers=headers
        )
        assert updated.status_code == 200
        assert updated.json()["cost_price"] == 25.0
        cleared = client.patch(
            f"/api/admin/products/{product_id}", json={"cost_price": None}, headers=headers
        )
        assert cleared.json()["cost_price"] is None
        db_session.expire_all()
        changes = [
            entry.details["changes"]
            for entry in db_session.scalars(
                select(AuditLog)
                .where(AuditLog.action == "PRODUCT_UPDATED", AuditLog.entity_id == product_id)
                .order_by(AuditLog.id)
            )
        ]
        assert changes == [
            {"cost_price": {"old": None, "new": 25.0}},
            {"cost_price": {"old": 25.0, "new": None}},
        ]
    finally:
        client.delete(f"/api/admin/products/{product_id}", headers=headers)


@pytest.mark.parametrize("cost", ["-1", "12.345", "abc", "10000000000000"])
def test_bad_cost_price_is_422(client, admin_user, db_session, cost):
    category = db_session.scalars(select(Category).where(Category.slug == "home")).one()
    response = client.post(
        "/api/admin/products",
        json={"title": "Bad cost", "price": "10.00", "cost_price": cost, "category_id": category.id},
        headers=admin_user["headers"],
    )
    assert response.status_code == 422
    assert error_code(response) == "VALIDATION_ERROR"
    assert response.json()["error"]["details"][0]["field"] == "cost_price"


def test_zero_cost_price_is_allowed(client, admin_user, db_session):
    category = db_session.scalars(select(Category).where(Category.slug == "home")).one()
    response = client.post(
        "/api/admin/products",
        json={"title": "Free sample", "price": "10.00", "cost_price": "0", "category_id": category.id},
        headers=admin_user["headers"],
    )
    assert response.status_code == 201
    assert response.json()["cost_price"] == 0.0
    client.delete(f"/api/admin/products/{response.json()['id']}", headers=admin_user["headers"])


def test_negative_cost_price_is_rejected_by_the_database(iso):
    with pytest.raises(IntegrityError):
        iso.product("10.00", "-1.00")
    iso.session.rollback()


def _seeded(db_session, products) -> dict[str, Product]:
    titles = [titles[seed.BASE_LANG] for _, titles, *_ in products]
    rows = db_session.scalars(select(Product).where(Product.title.in_(titles))).all()
    seeded = {}
    # With duplicate titles the oldest row is the seeded one
    for product in sorted(rows, key=lambda p: p.created_at, reverse=True):
        seeded[product.title] = product
    assert len(seeded) == len(products)
    return seeded


def test_original_seeded_products_have_a_cost_price_of_55_to_80_percent(db_session):
    for product in _seeded(db_session, seed.CORE_PRODUCTS).values():
        assert product.cost_price is not None
        assert Decimal("0.55") <= product.cost_price / product.price <= Decimal("0.80")


def test_seeded_cost_prices_are_below_the_price_and_mostly_55_to_80_percent(db_session):
    seeded = _seeded(db_session, seed.PRODUCTS)
    ratios = {title: p.cost_price / p.price for title, p in seeded.items()}
    assert all(0 < ratio < 1 for ratio in ratios.values())
    usual = [r for r in ratios.values() if Decimal("0.55") <= r <= Decimal("0.80")]
    assert len(usual) >= 0.85 * len(ratios)
    # A few on purpose, so that the margin advice has something to show
    assert any(r > Decimal("0.90") for r in ratios.values())
    assert sum(r < Decimal("0.50") for r in ratios.values()) >= 3


# --- Demo history script ---


def test_demo_script_needs_confirm(capsys):
    assert seed_demo_history.main([]) == 2
    out = capsys.readouterr().out
    assert "append-only" in out and "--confirm" in out


# The demo history is written for a fixed "now" and the analytics clock is frozen at
# the same moment, so the test gives the same answer on any day it runs. Two moments:
# an afternoon, and a night before 3:00 UTC (today's sales move to the day before).
DEMO_NOW = [
    datetime(2026, 6, 11, 14, 30, tzinfo=timezone.utc),
    datetime(2027, 1, 3, 1, 15, tzinfo=timezone.utc),
]
# Every advice of the scenario, and the only warnings the history may give
DEMO_ADVICE = {
    ("RESTOCK_BESTSELLER", "Veltano Sport sunglasses"),
    ("DECLINING", "Smartwatch"),
    ("NO_SALES", "Ombrelis Pilot sunglasses"),
    ("LOW_MARGIN_HIGH_VOLUME", "Voltrin 10000 power bank"),
    ("HIGH_MARGIN_LOW_VOLUME", "Amberlune Noir eau de parfum"),
}
DEMO_WARNINGS = {(code, title) for code, title in DEMO_ADVICE
                 if analytics_rules.INSIGHT_RULES[code].severity == "warning"}


@pytest.mark.parametrize("now", DEMO_NOW, ids=lambda now: now.strftime("%Y-%m-%d_%H%M"))
def test_demo_history_has_the_promised_shape(client, iso, monkeypatch, now):
    w = iso
    monkeypatch.setattr(tracking_service, "utc_now", lambda: now)
    # A clean store: no orders of other tests, only the seeded catalog active
    w.session.execute(delete(OrderItem))
    w.session.execute(delete(Order))
    seeded = [titles[seed.BASE_LANG] for _, titles, *_ in seed.PRODUCTS]
    w.session.execute(update(Product).where(Product.title.in_(seeded)).values(is_active=True))
    w.session.commit()

    stats = seed_demo_history.seed_history(w.session, now=now)
    w.session.commit()
    assert stats["buyers"] == len(seed_demo_history.DEMO_BUYERS)
    assert stats["orders"] > 300
    assert stats["steady_products"] == len(seed.PRODUCTS) - len(seed_demo_history.PROFILES)

    # Balances never below zero; saved amounts match the orders
    buyers = w.session.scalars(select(User).where(User.email.like("demo\\_%@example.com"))).all()
    assert len(buyers) == stats["buyers"]
    assert all(b.virtual_balance >= 0 for b in buyers)
    total = w.session.scalar(select(func.sum(Order.total_price)))
    assert sum(b.total_saved_amount for b in buyers) == total
    # One ORDER_CREATED per order, with the order's created_at
    created = w.session.scalar(
        select(func.count()).select_from(AuditLog).where(
            AuditLog.action == "ORDER_CREATED", AuditLog.request_id == "demo-history"
        )
    )
    assert created == stats["orders"]

    body = get(client, w, "insights")
    assert body["status"] == "OK"
    advice = {(a["code"], a["title"]) for a in body["insights"]}
    assert advice >= DEMO_ADVICE
    # No false warnings: neither from the steady catalog nor from the other scenario products
    assert {(a["code"], a["title"]) for a in body["insights"] if a["severity"] == "warning"} == DEMO_WARNINGS

    products = get(client, w, "products", sort="units", limit=200)["items"]
    assert by_title_units(products, "Ombrelis Pilot sunglasses") == 0
    # Every other seeded product sold in the last 30 days
    assert [p["title"] for p in products if p["units"] == 0] == ["Ombrelis Pilot sunglasses"]
    assert {p["title"] for p in products[:3]} >= {"Thermal mug"}

    summary = get(client, w, "summary")
    assert summary["extras"]["dp_packs_purchased"] > 0
    assert summary["extras"]["ad_rewards_granted"] > 0
    assert summary["kpis"]["current"]["profit_coverage_pct"] == 100.0
    assert get(client, w, "forecast", horizon=14)["status"] == "OK"

    # A second run is refused and changes nothing
    with pytest.raises(SystemExit):
        seed_demo_history.seed_history(w.session, now=now)


# The same advice for any date and time of the run, without a database: the events
# of the history for a moment in every hour of a whole week (the weekday pattern is
# the only part that moves with the calendar), counted into the last 30 days and the
# 30 days before them, with the thresholds of the analytics.
def demo_counts(now: datetime) -> tuple[dict, dict, dict]:
    products = {
        titles[seed.BASE_LANG]: SimpleNamespace(en=titles["en"], price=price)
        for _, titles, _, price, *_ in seed.PRODUCTS
    }
    rng = random.Random(seed_demo_history.RNG_SEED)
    buyers = [
        seed_demo_history.Buyer(name=name, joined_at=now - timedelta(days=days, hours=rng.randrange(1, 20)))
        for name, days in seed_demo_history.DEMO_BUYERS
    ]
    steady = [(products[title], days) for title, days in seed_demo_history.steady_intervals().items()]
    events = seed_demo_history.build_events(
        products, buyers, now, rng, steady=steady,
        steady_rng=random.Random(seed_demo_history.RNG_SEED + 2),
    )
    today = now.replace(hour=0, minute=0, second=0, microsecond=0)
    start, previous_start = today - timedelta(days=29), today - timedelta(days=59)
    current = {p.en: 0 for p in products.values()}
    previous = dict(current)
    extras = {"pack": 0, "ad": 0}
    for event in events:
        # Nothing in the last 3 hours (themes are bought long before)
        assert event.kind == "theme" or event.at <= now - timedelta(hours=3)
        if event.kind in extras and event.at >= start:
            extras[event.kind] += 1
        for product, quantity in event.lines:
            if event.at >= start:
                current[product.en] += quantity
            elif event.at >= previous_start:
                previous[product.en] += quantity
    return current, previous, extras


def test_demo_history_advice_holds_on_any_date():
    monday = datetime(2026, 12, 7, tzinfo=timezone.utc)
    for hour in range(7 * 24):
        now = monday + timedelta(hours=hour, minutes=(hour * 17) % 60)
        current, previous, extras = demo_counts(now)
        units = sorted(current.values())

        def share_above(n: int) -> Decimal:
            return Decimal(sum(u > n for u in units)) / len(units) * 100

        def growth(title: str) -> Decimal:
            return Decimal(current[title] - previous[title]) / previous[title] * 100

        assert [t for t, u in current.items() if u == 0] == ["Ombrelis Pilot sunglasses"], now
        assert max(current, key=current.get) in {"Thermal mug", "Veltano Sport sunglasses"}, now
        # RESTOCK_BESTSELLER: in the top 20 % and still growing
        veltano = current["Veltano Sport sunglasses"]
        assert share_above(veltano) < analytics_rules.RESTOCK_TOP_PCT, now
        assert growth("Veltano Sport sunglasses") >= analytics_rules.RESTOCK_MIN_GROWTH_PCT, now
        # LOW_MARGIN_HIGH_VOLUME needs the power bank in the top 30 %
        assert share_above(current["Voltrin 10000 power bank"]) < analytics_rules.LOW_MARGIN_TOP_PCT, now
        # HIGH_MARGIN_LOW_VOLUME needs the perfume in the bottom 30 %
        perfume = current["Amberlune Noir eau de parfum"]
        fewer = Decimal(sum(u < perfume for u in units)) / len(units) * 100
        assert fewer < analytics_rules.HIGH_MARGIN_BOTTOM_PCT, now
        # DECLINING for the smartwatch only
        declining = {
            title for title in current
            if previous[title] >= analytics_rules.DECLINING_MIN_PREVIOUS_UNITS
            and growth(title) <= -analytics_rules.DECLINING_MIN_DROP_PCT
        }
        assert declining == {"Smartwatch"}, now
        assert extras["pack"] > 0 and extras["ad"] > 0, now


def by_title_units(items: list[dict], title: str) -> int:
    return next(item["units"] for item in items if item["title"] == title)
