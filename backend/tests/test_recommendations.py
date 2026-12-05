"""GET /api/recommendations: popular and personalized home page products.

Recommendations depend on every order and product in the database, while the
shared test database keeps data from other tests. So most tests here run inside
one outer transaction (the `iso` fixture): the app gets a session bound to it,
all existing products are deactivated first, and everything is rolled back at
the end. Postgres now() is frozen inside a transaction, so timestamps are set
explicitly.
"""

import secrets
import uuid
from datetime import datetime, timedelta, timezone
from decimal import Decimal

import pytest
from sqlalchemy import update
from sqlalchemy.orm import Session

import app.database as app_database
from app.auth import create_access_token
from app.database import get_db
from app.main import app
from app.models import Category, Order, OrderItem, Product, User
from helpers import SHIPPING_ADDRESS, bearer, error_code, item, place_order, unique_email

URL = "/api/recommendations"
NOW = datetime.now(timezone.utc)


class World:
    """Builder for products, users and orders inside the isolated transaction."""

    def __init__(self, session: Session):
        self.session = session
        self._clock = NOW - timedelta(days=5)

    def category(self, slug: str) -> Category:
        return self.session.query(Category).filter_by(slug=slug).one()

    # Each new product is one minute newer than the previous one
    def product(
        self,
        category_slug: str = "home",
        *,
        is_active: bool = True,
        title: str | None = None,
        title_i18n: dict | None = None,
        created_at: datetime | None = None,
    ) -> Product:
        self._clock += timedelta(minutes=1)
        product = Product(
            category_id=self.category(category_slug).id,
            title=title or f"Rec product {uuid.uuid4().hex[:10]}",
            title_i18n=title_i18n,
            description="Created by recommendation tests",
            price=Decimal("10.00"),
            is_active=is_active,
            seller="Test Seller",
            created_at=created_at or self._clock,
        )
        self.session.add(product)
        self.session.commit()
        return product

    def user(self) -> User:
        user = User(email=unique_email("rec"), password_hash="x", role="client")
        self.session.add(user)
        self.session.commit()
        return user

    def headers(self, user: User, lang: str | None = None) -> dict[str, str]:
        headers = bearer(create_access_token(user))
        if lang:
            headers["Accept-Language"] = lang
        return headers

    # Inserts an order straight into the DB (lets tests choose created_at)
    def order(
        self,
        user: User,
        lines: list[tuple[Product, int]],
        *,
        days_ago: float = 1,
    ) -> Order:
        order = Order(
            user_id=user.id,
            tracking_number="DS-" + secrets.token_hex(5).upper(),
            idempotency_key=uuid.uuid4().hex,
            total_price=sum((p.price * q for p, q in lines), Decimal("0")),
            shipping_address=SHIPPING_ADDRESS,
            created_at=NOW - timedelta(days=days_ago),
        )
        self.session.add(order)
        self.session.flush()
        for product, quantity in lines:
            self.session.add(
                OrderItem(
                    order_id=order.id,
                    product_id=product.id,
                    quantity=quantity,
                    price_at_purchase=product.price,
                )
            )
        self.session.commit()
        return order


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
        # Clean catalog: seeded and other tests' products are hidden
        session.execute(update(Product).values(is_active=False))
        session.commit()
        yield World(session)
    finally:
        app.dependency_overrides.pop(get_db, None)
        session.close()
        outer.rollback()
        connection.close()


def ids(response) -> list[str]:
    return [entry["id"] for entry in response.json()["items"]]


def reasons(response) -> list[str]:
    return [entry["reason"] for entry in response.json()["items"]]


def csv(*products) -> str:
    return ",".join(str(p.id) for p in products)


# --- Guests: popular products ---


def test_guest_without_orders_gets_newest_products(client, iso):
    oldest = iso.product()
    middle = iso.product()
    newest = iso.product()
    iso.product(is_active=False)  # the newest of all, but inactive

    response = client.get(URL)

    assert response.status_code == 200, response.text
    body = response.json()
    assert body["strategy"] == "popular"
    assert ids(response) == [str(newest.id), str(middle.id), str(oldest.id)]
    assert reasons(response) == ["new", "new", "new"]
    assert all(entry["reason_category"] is None for entry in body["items"])


def test_guest_gets_most_bought_products_of_last_30_days_first(client, iso):
    less_bought = iso.product()
    most_bought = iso.product()
    not_bought = iso.product()
    buyer = iso.user()
    iso.order(buyer, [(less_bought, 1), (most_bought, 2)])
    iso.order(iso.user(), [(most_bought, 1)])

    response = client.get(URL)

    assert response.json()["strategy"] == "popular"
    assert ids(response) == [str(most_bought.id), str(less_bought.id), str(not_bought.id)]
    assert reasons(response) == ["popular", "popular", "new"]


def test_sales_older_than_30_days_only_fill_after_recent_ones(client, iso):
    sold_recently = iso.product()
    sold_long_ago = iso.product()
    never_sold = iso.product()
    buyer = iso.user()
    iso.order(buyer, [(sold_recently, 1)], days_ago=2)
    # Many more units, but outside the 30-day window
    iso.order(buyer, [(sold_long_ago, 50)], days_ago=40)

    response = client.get(URL)

    assert ids(response) == [
        str(sold_recently.id),
        str(sold_long_ago.id),
        str(never_sold.id),
    ]
    assert reasons(response) == ["popular", "popular", "new"]


def test_guest_client_ids_are_not_used(client, iso):
    favorite = iso.product("electronics")
    iso.product("electronics")

    response = client.get(URL, params={"favorite_ids": csv(favorite)})

    assert response.status_code == 200
    assert response.json()["strategy"] == "popular"


def test_response_never_contains_inactive_products(client, iso):
    active = iso.product("electronics")
    hidden_bought = iso.product("electronics", is_active=False)
    hidden_new = iso.product("electronics", is_active=False)
    user = iso.user()
    iso.order(user, [(hidden_bought, 5)])

    guest = client.get(URL)
    personal = client.get(URL, headers=iso.headers(user))

    for response in (guest, personal):
        assert ids(response) == [str(active.id)]
    assert str(hidden_new.id) not in ids(guest)
    assert personal.json()["strategy"] == "personalized"


def test_items_have_the_catalog_list_fields_plus_reason(client, iso):
    iso.product()

    recommendation = client.get(URL).json()["items"][0]
    catalog_item = client.get("/api/products").json()["items"][0]

    assert set(recommendation) == set(catalog_item) | {"reason", "reason_category"}
    assert recommendation["seller"] == "Test Seller"


# --- Signed-in users: personalized products ---


def test_user_with_purchase_gets_that_category_first(client, iso):
    bought = iso.product("electronics")
    same_category_old = iso.product("electronics")
    same_category_new = iso.product("electronics")
    other_category = iso.product("home")
    # Popular product of another category still comes after the user's category
    iso.order(iso.user(), [(other_category, 10)])

    user = iso.user()
    headers = iso.headers(user)
    checkout = place_order(client, headers, [item(bought)])
    assert checkout.status_code == 201, checkout.text

    response = client.get(URL, headers=headers)

    body = response.json()
    assert body["strategy"] == "personalized"
    assert ids(response) == [
        str(same_category_new.id),
        str(same_category_old.id),
        str(other_category.id),
    ]
    assert reasons(response) == ["category_purchased", "category_purchased", "popular"]
    assert body["items"][0]["reason_category"] == "Electronics"
    assert body["items"][2]["reason_category"] is None
    assert str(bought.id) not in ids(response)


@pytest.mark.parametrize(
    ("param", "reason"),
    [
        ("favorite_ids", "category_favorite"),
        ("compare_ids", "category_compared"),
        ("cart_ids", "category_cart"),
    ],
)
def test_client_ids_give_their_reason_and_are_not_returned(client, iso, param, reason):
    signal = iso.product("clothing")
    same_category = iso.product("clothing")
    other = iso.product("home")
    user = iso.user()

    response = client.get(URL, params={param: csv(signal)}, headers=iso.headers(user))

    body = response.json()
    assert body["strategy"] == "personalized"
    assert ids(response) == [str(same_category.id), str(other.id)]
    assert reasons(response) == [reason, "new"]
    assert body["items"][0]["reason_category"] == "Clothing"
    assert str(signal.id) not in ids(response)


def test_purchase_outweighs_cart(client, iso):
    bought = iso.product("electronics")
    in_cart = iso.product("home")
    home_candidate = iso.product("home")  # newer than the electronics candidate
    electronics_candidate = iso.product("electronics")
    home_candidate_newest = iso.product("home")
    user = iso.user()
    iso.order(user, [(bought, 1)])

    response = client.get(URL, params={"cart_ids": csv(in_cart)}, headers=iso.headers(user))

    # electronics: purchase = 3; home: cart = 1
    assert ids(response) == [
        str(electronics_candidate.id),
        str(home_candidate_newest.id),
        str(home_candidate.id),
    ]
    assert reasons(response) == ["category_purchased", "category_cart", "category_cart"]


def test_reason_is_the_strongest_signal_of_the_category(client, iso):
    bought = iso.product("electronics")
    in_cart = iso.product("electronics")
    favorite = iso.product("electronics")
    candidate = iso.product("electronics")
    user = iso.user()
    iso.order(user, [(bought, 1)], days_ago=60)

    response = client.get(
        URL,
        params={"cart_ids": csv(in_cart), "favorite_ids": csv(favorite)},
        headers=iso.headers(user),
    )

    assert ids(response) == [str(candidate.id)]
    assert reasons(response) == ["category_purchased"]


def test_two_favorites_outweigh_one_purchase(client, iso):
    bought = iso.product("electronics")
    favorite_one = iso.product("clothing")
    favorite_two = iso.product("clothing")
    clothing_candidate = iso.product("clothing")
    electronics_candidate = iso.product("electronics")
    user = iso.user()
    iso.order(user, [(bought, 1)])

    response = client.get(
        URL,
        params={"favorite_ids": csv(favorite_one, favorite_two)},
        headers=iso.headers(user),
    )

    # clothing: 2 + 2 = 4 beats electronics: 3
    assert ids(response) == [str(clothing_candidate.id), str(electronics_candidate.id)]
    assert reasons(response) == ["category_favorite", "category_purchased"]


def test_unknown_and_inactive_ids_are_ignored(client, iso):
    inactive = iso.product("electronics", is_active=False)
    iso.product("electronics")
    newest = iso.product("home")
    user = iso.user()

    response = client.get(
        URL,
        params={"favorite_ids": f"{uuid.uuid4()},{inactive.id}", "cart_ids": str(uuid.uuid4())},
        headers=iso.headers(user),
    )

    assert response.status_code == 200, response.text
    body = response.json()
    # No usable signal left -> plain popular list
    assert body["strategy"] == "popular"
    assert ids(response)[0] == str(newest.id)
    assert set(reasons(response)) == {"new"}


def test_user_without_signals_gets_popular(client, iso):
    popular = iso.product()
    iso.product()
    iso.order(iso.user(), [(popular, 1)])

    response = client.get(URL, headers=iso.headers(iso.user()))

    assert response.json()["strategy"] == "popular"
    assert ids(response)[0] == str(popular.id)
    assert reasons(response) == ["popular", "new"]


def test_result_is_deterministic(client, iso):
    for slug in ("home", "home", "electronics", "clothing", "clothing"):
        iso.product(slug)
    user = iso.user()
    headers = iso.headers(user)
    params = {"favorite_ids": csv(iso.product("clothing"))}

    first = client.get(URL, params=params, headers=headers).json()
    second = client.get(URL, params=params, headers=headers).json()

    assert first == second


# --- Limit ---


def test_limit_defaults_to_8_and_caps_the_list(client, iso):
    products = [iso.product() for _ in range(13)]

    default = client.get(URL)
    one = client.get(URL, params={"limit": 1})
    twelve = client.get(URL, params={"limit": 12})

    assert len(ids(default)) == 8
    assert ids(one) == [str(products[-1].id)]
    assert len(ids(twelve)) == 12


def test_personalized_list_respects_limit(client, iso):
    favorite = iso.product("clothing")
    clothing = [iso.product("clothing") for _ in range(3)]
    iso.product("home")
    user = iso.user()

    response = client.get(
        URL, params={"limit": 2, "favorite_ids": csv(favorite)}, headers=iso.headers(user)
    )

    assert ids(response) == [str(clothing[2].id), str(clothing[1].id)]


@pytest.mark.parametrize("limit", [0, 13, -1])
def test_limit_out_of_range_returns_422(client, limit):
    response = client.get(URL, params={"limit": limit})

    assert response.status_code == 422
    assert error_code(response) == "VALIDATION_ERROR"


# --- Validation and auth ---


@pytest.mark.parametrize("param", ["favorite_ids", "compare_ids", "cart_ids"])
def test_invalid_uuid_returns_422(client, param):
    response = client.get(URL, params={param: f"{uuid.uuid4()},not-a-uuid"})

    assert response.status_code == 422
    assert error_code(response) == "VALIDATION_ERROR"
    assert response.json()["error"]["details"][0]["field"] == f"query.{param}"


@pytest.mark.parametrize("param", ["favorite_ids", "compare_ids", "cart_ids"])
def test_more_than_20_ids_returns_422(client, param):
    too_many = ",".join(str(uuid.uuid4()) for _ in range(21))

    response = client.get(URL, params={param: too_many})

    assert response.status_code == 422
    assert error_code(response) == "VALIDATION_ERROR"


def test_20_ids_and_empty_parts_are_accepted(client):
    twenty = ",".join(str(uuid.uuid4()) for _ in range(20)) + ","

    response = client.get(URL, params={"cart_ids": twenty})

    assert response.status_code == 200, response.text


@pytest.mark.parametrize(
    "authorization", ["Bearer not-a-jwt", "Basic dXNlcjpwYXNz", "Bearer"]
)
def test_invalid_token_returns_401(client, authorization):
    response = client.get(URL, headers={"Authorization": authorization})

    assert response.status_code == 401
    assert error_code(response) == "UNAUTHORIZED"


def test_real_login_token_is_accepted(client, auth_headers):
    response = client.get(URL, headers=auth_headers)

    assert response.status_code == 200, response.text
    assert response.json()["strategy"] in ("popular", "personalized")


# --- Localization ---


@pytest.mark.parametrize(
    ("lang", "title", "category"),
    [
        ("en", "Lamp", "Home"),
        ("pl", "Lampa", "Dom"),
        ("uk", "Лампа", "Дім"),
    ],
)
def test_titles_and_categories_are_localized(client, iso, lang, title, category):
    favorite = iso.product("home")
    iso.product("home", title="Лампа", title_i18n={"en": "Lamp", "pl": "Lampa", "uk": "Лампа"})
    user = iso.user()

    response = client.get(
        URL, params={"favorite_ids": csv(favorite)}, headers=iso.headers(user, lang)
    )

    entry = response.json()["items"][0]
    assert entry["title"] == title
    assert entry["category"] == category
    assert entry["reason"] == "category_favorite"
    assert entry["reason_category"] == category
    assert "Accept-Language" in response.headers["Vary"]
