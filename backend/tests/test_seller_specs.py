"""Product seller and specs: responses, localization, admin editing, search, seed."""

import uuid

import pytest
from sqlalchemy import func, select, text

import seed
from app.core.lang import localized_specs
from app.models import AuditLog, Category, Product
from helpers import error_code

LANGS = ["en", "pl", "uk"]
HOODIE = "Худі оверсайз"
HOODIE_SPECS = {
    "en": {"material": "Cotton", "fit": "Oversized", "fabric_weight_gsm": "320"},
    "pl": {"material": "Bawełna", "fit": "Oversize", "fabric_weight_gsm": "320"},
    "uk": {"material": "Бавовна", "fit": "Оверсайз", "fabric_weight_gsm": "320"},
}
SELLERS = {"TechHub", "SportZone", "HomeNest", "StyleLab"}
LAPTOP_CODES = {"screen", "cpu", "ram", "storage", "battery_hours", "weight_kg"}
SUNGLASSES_CODES = {"lens", "uv_protection", "frame_material", "weight_g"}


def lang_header(lang: str) -> dict[str, str]:
    return {"Accept-Language": lang}


def catalog(client, headers=None, **params) -> list[dict]:
    response = client.get(
        "/api/products", params={"page_size": 50, **params}, headers=headers or {}
    )
    assert response.status_code == 200, response.text
    return response.json()["items"]


def seed_product(db_session, base_title: str) -> Product:
    return db_session.scalars(select(Product).where(Product.title == base_title)).one()


@pytest.fixture
def home_category_id(db_session) -> int:
    return db_session.scalars(select(Category.id).where(Category.slug == "home")).one()


@pytest.fixture
def admin_create(client, admin_user, home_category_id):
    """Factory: POST /api/admin/products with the given extra fields."""

    def factory(**fields):
        return client.post(
            "/api/admin/products",
            json={
                "title": f"Spec probe {uuid.uuid4().hex[:12]}",
                "price": "10.00",
                "category_id": home_category_id,
                **fields,
            },
            headers=admin_user["headers"],
        )

    return factory


@pytest.fixture
def admin_patch(client, admin_user):
    def patch(product_id: str, **fields):
        return client.patch(
            f"/api/admin/products/{product_id}", json=fields, headers=admin_user["headers"]
        )

    return patch


def audit_entries(db_session, product_id: str) -> list[AuditLog]:
    db_session.expire_all()
    return list(
        db_session.scalars(
            select(AuditLog)
            .where(AuditLog.entity_type == "product", AuditLog.entity_id == product_id)
            .order_by(AuditLog.id)
        )
    )


# --- Responses and localization ---


@pytest.mark.parametrize("lang", LANGS)
def test_seller_and_localized_specs_in_every_product_response(
    client, admin_user, db_session, lang
):
    product_id = str(seed_product(db_session, HOODIE).id)
    details = client.get(f"/api/products/{product_id}", headers=lang_header(lang)).json()
    listed = catalog(client, lang_header(lang), category="clothing")
    admin_listed = client.get(
        "/api/admin/products",
        params={"q": HOODIE},
        headers={**admin_user["headers"], **lang_header(lang)},
    ).json()["items"]

    for body in (
        details,
        next(p for p in listed if p["id"] == product_id),
        next(p for p in admin_listed if p["id"] == product_id),
    ):
        assert body["seller"] == "StyleLab"
        assert body["specs"] == HOODIE_SPECS[lang]


def test_product_without_seller_and_specs_returns_nulls(client, make_product):
    body = client.get(f"/api/products/{make_product().id}").json()
    assert body["seller"] is None
    assert body["specs"] is None


def test_localized_specs_fallback_chain():
    specs = {
        "ram": "16 GB",
        "full": {"en": "Yes", "pl": "Tak", "uk": "Так"},
        "no_pl": {"en": "Steel", "uk": "Сталь"},
        "only_uk": {"uk": "Бавовна"},
        "unusable": {},
    }
    assert localized_specs(specs, "pl") == {
        "ram": "16 GB",
        "full": "Tak",
        "no_pl": "Steel",  # no pl -> en
        "only_uk": "Бавовна",  # no pl, no en -> any
    }
    assert localized_specs(None, "en") is None
    assert localized_specs({}, "en") is None


# --- Admin create and update ---


def test_admin_creates_product_with_seller_and_specs(client, admin_create, db_session):
    response = admin_create(
        seller="  Probe Shop  ",
        specs={"ram": "  16 GB ", "material": {"pl": "Stal", "uk": " Сталь "}},
    )
    assert response.status_code == 201, response.text
    body = response.json()
    assert body["seller"] == "Probe Shop"
    assert body["specs"] == {"ram": "16 GB", "material": "Stal"}  # no en -> any

    public = client.get(f"/api/products/{body['id']}", headers=lang_header("uk")).json()
    assert public["seller"] == "Probe Shop"
    assert public["specs"] == {"ram": "16 GB", "material": "Сталь"}

    entry = audit_entries(db_session, body["id"])[0]
    assert entry.action == "PRODUCT_CREATED"
    assert entry.details["seller"] == "Probe Shop"
    assert entry.details["specs"] == {
        "ram": "16 GB", "material": {"pl": "Stal", "uk": "Сталь"}
    }


def test_admin_updates_seller_and_specs_with_audit(admin_create, admin_patch, db_session):
    product_id = admin_create(seller="Old Shop", specs={"ram": "8 GB"}).json()["id"]
    new_specs = {"ram": "16 GB", "color": {"en": "Red", "pl": "Czerwony"}}

    updated = admin_patch(product_id, seller=" New Shop ", specs=new_specs)
    assert updated.status_code == 200, updated.text
    assert updated.json()["seller"] == "New Shop"
    assert updated.json()["specs"] == {"ram": "16 GB", "color": "Red"}

    entries = audit_entries(db_session, product_id)
    assert [e.action for e in entries] == ["PRODUCT_CREATED", "PRODUCT_UPDATED"]
    assert entries[1].details["changes"] == {
        "seller": {"old": "Old Shop", "new": "New Shop"},
        "specs": {"old": {"ram": "8 GB"}, "new": new_specs},
    }

    # The same values (in another key order) change nothing and are not audited
    reordered = dict(reversed(new_specs.items()))
    assert admin_patch(product_id, seller="New Shop", specs=reordered).status_code == 200
    assert len(audit_entries(db_session, product_id)) == 2

    # Fields that are not sent stay untouched
    other = admin_patch(product_id, price="20.00").json()
    assert other["seller"] == "New Shop"
    assert other["specs"] == {"ram": "16 GB", "color": "Red"}


@pytest.mark.parametrize(
    "payload",
    [{"seller": "   ", "specs": {}}, {"seller": "", "specs": None}, {"seller": None, "specs": None}],
)
def test_admin_clears_seller_and_specs(admin_create, admin_patch, db_session, payload):
    product_id = admin_create(seller="Old Shop", specs={"ram": "8 GB"}).json()["id"]
    response = admin_patch(product_id, **payload)
    assert response.status_code == 200, response.text
    assert response.json()["seller"] is None
    assert response.json()["specs"] is None
    # Both columns hold SQL NULL (not "" or a JSON null)
    row = db_session.execute(
        text("SELECT seller IS NULL, specs IS NULL FROM products WHERE id = :id"),
        {"id": product_id},
    ).one()
    assert tuple(row) == (True, True)


def test_admin_accepts_values_at_the_limits(admin_create):
    specs = {f"key_{n}": "v" for n in range(11)}
    specs["k" * 40] = {"en": "x" * 80}
    response = admin_create(seller="s" * 80, specs=specs)
    assert response.status_code == 201, response.text
    assert len(response.json()["specs"]) == 12


@pytest.mark.parametrize(
    "payload",
    [
        # Invalid keys
        {"specs": {"RAM": "16 GB"}},
        {"specs": {"1ram": "16 GB"}},
        {"specs": {"_ram": "16 GB"}},
        {"specs": {"ram size": "16 GB"}},
        {"specs": {"ram-size": "16 GB"}},
        {"specs": {"пам": "16 GB"}},
        {"specs": {"": "16 GB"}},
        {"specs": {" ram": "16 GB"}},
        {"specs": {"ram\n": "16 GB"}},
        {"specs": {"k" * 41: "16 GB"}},
        {"specs": {f"key_{n}": "v" for n in range(13)}},
        # Invalid values
        {"specs": {"ram": "x" * 81}},
        {"specs": {"ram": {"en": "x" * 81}}},
        {"specs": {"ram": ""}},
        {"specs": {"ram": "   "}},
        {"specs": {"ram": {"en": " "}}},
        {"specs": {"ram": 16}},
        {"specs": {"ram": True}},
        {"specs": {"ram": None}},
        {"specs": {"ram": ["16 GB"]}},
        {"specs": {"ram": {}}},
        {"specs": {"ram": {"de": "16 GB"}}},
        {"specs": {"ram": {"en": "16 GB", "ua": "16 GB"}}},
        {"specs": {"ram": {"en": None}}},
        {"specs": {"ram": {"en": {"en": "16 GB"}}}},
        {"specs": {"ram": "16\x00GB"}},
        {"specs": ["ram"]},
        {"specs": "ram"},
        # Invalid seller
        {"seller": "x" * 81},
        {"seller": 5},
        {"seller": "Shop\x00"},
    ],
)
def test_admin_rejects_invalid_seller_and_specs(admin_create, admin_patch, payload):
    created = admin_create(**payload)
    assert created.status_code == 422, created.text
    assert error_code(created) == "VALIDATION_ERROR"

    product_id = admin_create().json()["id"]
    patched = admin_patch(product_id, **payload)
    assert patched.status_code == 422, patched.text


# --- Search and seller filter ---


def test_search_matches_seller(client, admin_user, admin_create):
    token = uuid.uuid4().hex[:10]
    product_id = admin_create(seller=f"Shop {token}").json()["id"]

    assert [p["id"] for p in catalog(client, q=f"SHOP {token}")] == [product_id]
    admin_found = client.get(
        "/api/admin/products", params={"q": token}, headers=admin_user["headers"]
    ).json()["items"]
    assert [p["id"] for p in admin_found] == [product_id]


def test_search_matches_seeded_seller(client):
    items = catalog(client, q="techhub")
    assert len(items) >= 3
    assert {p["seller"] for p in items} == {"TechHub"}


def test_seller_filter_is_exact(client, admin_create):
    token = uuid.uuid4().hex[:10]
    product_id = admin_create(seller=f"Shop {token}").json()["id"]
    admin_create(seller=f"Shop {token} Plus")

    assert [p["id"] for p in catalog(client, seller=f"Shop {token}")] == [product_id]
    assert catalog(client, seller=f"shop {token}") == []
    assert catalog(client, seller=token) == []


def test_seller_filter_combines_with_category(client):
    response = client.get(
        "/api/products", params={"seller": "StyleLab", "category": "accessories"}
    )
    assert response.status_code == 200
    body = response.json()
    assert body["total"] == len(body["items"]) == 3
    assert {(p["seller"], p["category_slug"]) for p in body["items"]} == {
        ("StyleLab", "accessories")
    }


def test_too_long_seller_filter_returns_422(client):
    assert client.get("/api/products", params={"seller": "x" * 81}).status_code == 422


# --- Seed data ---


@pytest.mark.parametrize(
    ("query", "category", "codes", "price_range"),
    [
        ("Ноутбук ", "electronics", LAPTOP_CODES, (18000, 45000)),
        ("Сонцезахисні окуляри ", "accessories", SUNGLASSES_CODES, (800, 3500)),
    ],
)
def test_seeded_products_are_comparable(client, query, category, codes, price_range):
    items = catalog(client, lang_header("uk"), q=query, category=category)
    assert len(items) >= 3
    assert len({p["seller"] for p in items}) >= 2
    assert {p["seller"] for p in items} <= SELLERS
    assert all(set(p["specs"]) == codes for p in items)
    assert all(price_range[0] <= p["price"] <= price_range[1] for p in items)
    assert len({p["price"] for p in items}) == len(items)


def test_every_seeded_product_has_seller_specs_and_translations(db_session):
    for _, titles, *_ in seed.PRODUCTS:
        product = seed_product(db_session, titles["uk"])
        assert product.seller in SELLERS
        assert 3 <= len(product.specs) <= 6
        assert set(product.title_i18n) == set(product.description_i18n) == set(LANGS)
        for value in product.specs.values():
            assert isinstance(value, str) or set(value) == set(LANGS)


def test_seed_is_idempotent_and_fills_only_missing_values(db_session):
    product_count = select(func.count()).select_from(Product)
    category_count = select(func.count()).select_from(Category)
    before = db_session.scalar(product_count), db_session.scalar(category_count)

    product = seed_product(db_session, HOODIE)
    original = product.seller, product.specs
    product.seller = None
    product.specs = {"material": "Edited by admin"}
    db_session.commit()
    try:
        seed.main()
        db_session.expire_all()
        assert product.seller == original[0]
        assert product.specs == {"material": "Edited by admin"}
        after = db_session.scalar(product_count), db_session.scalar(category_count)
        assert after == before
    finally:
        product.seller, product.specs = original
        db_session.commit()


def test_seed_adds_a_missing_product_to_a_seeded_database(db_session):
    title = "Ноутбук Orvelin Air 14"
    db_session.delete(seed_product(db_session, title))
    db_session.commit()
    seed.main()
    product = seed_product(db_session, title)
    assert product.category.slug == "electronics"
    assert product.seller == "HomeNest"
