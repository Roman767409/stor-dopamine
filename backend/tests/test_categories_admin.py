"""Category management (admin only) and GET /api/wallet/balance."""

import uuid

import pytest
from sqlalchemy import delete, select, text

from app.models import AuditLog, Category, Product
from helpers import error_code, get_me, item, place_order

CATEGORIES = "/api/categories"
MISSING_ID = 2**31 - 1


def payload(**overrides) -> dict:
    suffix = uuid.uuid4().hex[:10]
    return {
        "name": f"Тест {suffix}",
        "slug": f"test-{suffix}",
        "name_i18n": {"en": f"Test {suffix}", "pl": f"Próba {suffix}", "uk": f"Тест {suffix}"},
        **overrides,
    }


@pytest.fixture
def make_category(client, admin_user, db_session):
    """Factory: creates a category through the API; removed with its products afterwards,
    so the other test modules see only the seeded categories."""
    created: list[int] = []

    def factory(**overrides) -> dict:
        response = client.post(
            CATEGORIES, json=payload(**overrides), headers=admin_user["headers"]
        )
        assert response.status_code == 201, response.text
        created.append(response.json()["id"])
        return response.json()

    yield factory

    db_session.rollback()
    db_session.execute(delete(Product).where(Product.category_id.in_(created)))
    db_session.execute(delete(Category).where(Category.id.in_(created)))
    db_session.commit()


def audit_entries(db_session, category_id: int) -> list[AuditLog]:
    db_session.expire_all()
    return list(
        db_session.scalars(
            select(AuditLog)
            .where(
                AuditLog.entity_type == "category",
                AuditLog.entity_id == str(category_id),
            )
            .order_by(AuditLog.id)
        )
    )


def public_category(client, category_id: int, lang: str = "en") -> dict | None:
    response = client.get(CATEGORIES, headers={"Accept-Language": lang})
    assert response.status_code == 200
    return next((c for c in response.json() if c["id"] == category_id), None)


# --- Access ---


@pytest.mark.parametrize(
    ("method", "path"),
    [("POST", CATEGORIES), ("PUT", f"{CATEGORIES}/1"), ("DELETE", f"{CATEGORIES}/1")],
)
def test_category_changes_are_admin_only(client, auth_headers, db_session, method, path):
    def snapshot():
        db_session.expire_all()
        return [
            (c.id, c.name, c.slug, c.name_i18n)
            for c in db_session.scalars(select(Category).order_by(Category.id))
        ]

    before = snapshot()
    body = None if method == "DELETE" else payload()

    anonymous = client.request(method, path, json=body)
    assert anonymous.status_code == 401
    assert set(anonymous.json()["error"]) == {"code", "message", "details", "request_id"}

    forbidden = client.request(method, path, json=body, headers=auth_headers)
    assert forbidden.status_code == 403
    assert error_code(forbidden) == "FORBIDDEN"

    assert snapshot() == before


# --- Create ---


def test_create_category(client, make_category, admin_user, db_session):
    created = make_category()

    assert created["products_count"] == 0
    assert set(created["name_i18n"]) == {"en", "pl", "uk"}
    # The public list shows it at once, in the request language
    for lang in ("en", "pl", "uk"):
        listed = public_category(client, created["id"], lang)
        assert listed == {
            "id": created["id"],
            "name": created["name_i18n"][lang],
            "slug": created["slug"],
            "products_count": 0,
        }

    (entry,) = audit_entries(db_session, created["id"])
    assert entry.action == "CATEGORY_CREATED"
    assert entry.actor_email == admin_user["email"]
    assert entry.request_id
    assert entry.details == {
        "name": created["name"],
        "slug": created["slug"],
        "name_i18n": created["name_i18n"],
    }


def test_create_category_without_translations(client, make_category, db_session):
    created = make_category(name_i18n=None)

    assert created["name_i18n"] is None
    assert public_category(client, created["id"], "pl")["name"] == created["name"]
    # SQL NULL, not a JSON null
    is_null = db_session.scalar(
        text("SELECT name_i18n IS NULL FROM categories WHERE id = :id"),
        {"id": created["id"]},
    )
    assert is_null is True


@pytest.mark.parametrize("field", ["name", "slug"])
def test_create_duplicate_returns_409(client, make_category, admin_user, field):
    existing = make_category()
    response = client.post(
        CATEGORIES,
        json=payload(**{field: existing[field]}),
        headers=admin_user["headers"],
    )
    assert response.status_code == 409
    assert error_code(response) == "CATEGORY_ALREADY_EXISTS"
    assert response.json()["error"]["details"] == {"field": field}


@pytest.mark.parametrize(
    "overrides",
    [
        {"name": "  "},
        {"name": "x" * 81},
        {"name": "a\x00b"},
        {"slug": "With Spaces"},
        {"slug": "-edge"},
        {"slug": "x" * 101},
        {"name_i18n": {"de": "Test"}},
        {"name_i18n": {"en": "x" * 81}},
        {"name_i18n": {"en": "a\x00b"}},
        {"unknown": 1},
    ],
)
def test_create_invalid_body_returns_422(client, admin_user, overrides):
    response = client.post(
        CATEGORIES, json=payload(**overrides), headers=admin_user["headers"]
    )
    assert response.status_code == 422
    assert error_code(response) == "VALIDATION_ERROR"


# --- Replace ---


def test_replace_category(client, make_category, admin_user, db_session):
    created = make_category()
    body = payload(slug=created["slug"], name_i18n={"en": "Renamed"})

    response = client.put(
        f"{CATEGORIES}/{created['id']}", json=body, headers=admin_user["headers"]
    )
    assert response.status_code == 200, response.text
    assert response.json() == {
        "id": created["id"],
        "name": body["name"],
        "slug": created["slug"],
        "name_i18n": {"en": "Renamed", "pl": None, "uk": None},
        "products_count": 0,
    }
    assert public_category(client, created["id"], "pl")["name"] == "Renamed"

    # Only the changed fields are audited
    entry = audit_entries(db_session, created["id"])[-1]
    assert entry.action == "CATEGORY_UPDATED"
    assert entry.actor_email == admin_user["email"]
    assert entry.details == {
        "changes": {
            "name": {"old": created["name"], "new": body["name"]},
            "name_i18n": {"old": created["name_i18n"], "new": {"en": "Renamed"}},
        }
    }


def test_replace_without_changes_is_not_audited(
    client, make_category, admin_user, db_session
):
    created = make_category()
    body = {field: created[field] for field in ("name", "slug", "name_i18n")}
    response = client.put(
        f"{CATEGORIES}/{created['id']}", json=body, headers=admin_user["headers"]
    )
    assert response.status_code == 200
    assert response.json() == created
    assert [e.action for e in audit_entries(db_session, created["id"])] == [
        "CATEGORY_CREATED"
    ]


def test_replace_needs_every_field(client, make_category, admin_user):
    created = make_category()
    response = client.put(
        f"{CATEGORIES}/{created['id']}",
        json={"name": created["name"], "slug": created["slug"]},
        headers=admin_user["headers"],
    )
    assert response.status_code == 422
    assert response.json()["error"]["details"][0]["field"] == "name_i18n"


def test_replace_with_a_taken_slug_returns_409(
    client, make_category, admin_user, db_session
):
    first, second = make_category(), make_category()
    response = client.put(
        f"{CATEGORIES}/{second['id']}",
        json=payload(slug=first["slug"]),
        headers=admin_user["headers"],
    )
    assert response.status_code == 409
    assert error_code(response) == "CATEGORY_ALREADY_EXISTS"
    # Nothing is saved, neither the change nor an audit entry
    assert public_category(client, second["id"])["slug"] == second["slug"]
    assert len(audit_entries(db_session, second["id"])) == 1


# --- Delete ---


def test_delete_empty_category(client, make_category, admin_user, db_session):
    created = make_category()
    url = f"{CATEGORIES}/{created['id']}"

    response = client.delete(url, headers=admin_user["headers"])
    assert response.status_code == 204
    assert response.content == b""
    assert public_category(client, created["id"]) is None

    entry = audit_entries(db_session, created["id"])[-1]
    assert entry.action == "CATEGORY_DELETED"
    assert entry.actor_email == admin_user["email"]
    assert entry.details["slug"] == created["slug"]

    assert client.delete(url, headers=admin_user["headers"]).status_code == 404


@pytest.mark.parametrize("is_active", [True, False])
def test_delete_category_with_products_returns_409(
    client, make_category, make_product, admin_user, db_session, is_active
):
    created = make_category()
    make_product(category_slug=created["slug"], is_active=is_active)

    response = client.delete(
        f"{CATEGORIES}/{created['id']}", headers=admin_user["headers"]
    )
    assert response.status_code == 409
    error = response.json()["error"]
    assert error["code"] == "CATEGORY_NOT_EMPTY"
    assert error["details"] == {"products_count": 1}

    listed = public_category(client, created["id"])
    assert listed["products_count"] == int(is_active)
    assert [e.action for e in audit_entries(db_session, created["id"])] == [
        "CATEGORY_CREATED"
    ]


# --- Unknown ids ---


@pytest.mark.parametrize("method", ["PUT", "DELETE"])
def test_unknown_category_returns_404(client, admin_user, method):
    response = client.request(
        method,
        f"{CATEGORIES}/{MISSING_ID}",
        json=payload() if method == "PUT" else None,
        headers=admin_user["headers"],
    )
    assert response.status_code == 404
    assert error_code(response) == "CATEGORY_NOT_FOUND"


@pytest.mark.parametrize("category_id", ["0", "abc", str(2**31)])
def test_bad_category_id_returns_422(client, admin_user, category_id):
    response = client.delete(
        f"{CATEGORIES}/{category_id}", headers=admin_user["headers"]
    )
    assert response.status_code == 422


# --- Wallet ---


def test_wallet_balance_matches_me(client, auth_headers, make_product):
    response = client.get("/api/wallet/balance", headers=auth_headers)
    assert response.status_code == 200
    assert response.json() == {"virtual_balance": 100000.0, "currency": "DP"}

    order = place_order(client, auth_headers, [item(make_product("150.50"))])
    assert order.status_code == 201, order.text
    balance = client.get("/api/wallet/balance", headers=auth_headers).json()
    assert balance["virtual_balance"] == 99849.5
    assert balance["virtual_balance"] == get_me(client, auth_headers)["virtual_balance"]


def test_wallet_balance_without_token_returns_401(client):
    response = client.get("/api/wallet/balance")
    assert response.status_code == 401
    assert "error" in response.json()
