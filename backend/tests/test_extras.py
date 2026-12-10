"""Extras: paid DP pack (simulated payment), rewarded ad, winter theme.

No network: the payment provider is the simulated one or a fake, and time for the
ad tokens comes from a controllable clock instead of real waiting.
"""

import threading
import uuid
from datetime import datetime, timedelta, timezone
from decimal import Decimal

import jwt
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.auth import ALGORITHM, JWT_SECRET
from app.main import app
from app.models import AuditLog, User
from app.services import extras_service
from app.services.payments import PaymentResult, SimulatedPaymentProvider, get_payment_provider
from helpers import bearer, error_code, get_me, item, place_order

EXTRAS_URL = "/api/extras"
PACK_URL = "/api/extras/packs/dp_pack_paid/purchase"
THEME_URL = "/api/extras/themes/winter/purchase"
THEME_SELECT_URL = "/api/extras/theme"
AD_START_URL = "/api/extras/ads/start"
AD_COMPLETE_URL = "/api/extras/ads/complete"

EXTRAS_ACTIONS = ("DP_PACK_PURCHASED", "AD_REWARD_GRANTED", "THEME_PURCHASED", "THEME_CHANGED")


class Clock:
    """Stands in for extras_service._now: starts at the real time, moves on demand."""

    def __init__(self):
        self.now = datetime.now(timezone.utc)

    def __call__(self) -> datetime:
        return self.now

    def advance(self, seconds: float) -> None:
        self.now += timedelta(seconds=seconds)


class RecordingProvider:
    """Fake payment provider that records what it was given."""

    def __init__(self, approved: bool = True):
        self.approved = approved
        self.calls: list[tuple] = []

    def charge(self, amount_eur, idempotency_key):
        self.calls.append((amount_eur, idempotency_key))
        return PaymentResult(approved=self.approved, payment_id="fake_1", provider="fake")


@pytest.fixture
def clock(monkeypatch) -> Clock:
    fake = Clock()
    monkeypatch.setattr(extras_service, "_now", fake)
    return fake


@pytest.fixture
def account(register_and_login) -> dict:
    return register_and_login()


@pytest.fixture
def payment_provider():
    """Replaces the payment provider for one test."""
    providers = []

    def install(provider):
        app.dependency_overrides[get_payment_provider] = lambda: provider
        providers.append(provider)
        return provider

    yield install
    app.dependency_overrides.pop(get_payment_provider, None)


def new_key() -> str:
    return uuid.uuid4().hex


def buy_pack(client, headers, key=None, **kwargs):
    return client.post(PACK_URL, headers={**headers, "Idempotency-Key": key or new_key()}, **kwargs)


def buy_theme(client, headers, key=None, url=THEME_URL, **kwargs):
    return client.post(url, headers={**headers, "Idempotency-Key": key or new_key()}, **kwargs)


def start_ad(client, headers) -> str:
    response = client.post(AD_START_URL, headers=headers)
    assert response.status_code == 200, response.text
    return response.json()["ad_token"]


def complete_ad(client, headers, token):
    return client.post(AD_COMPLETE_URL, json={"ad_token": token}, headers=headers)


def watch_ad(client, headers, clock, seconds: float = 6):
    token = start_ad(client, headers)
    clock.advance(seconds)
    return complete_ad(client, headers, token)


def entries(db_session, account, action=None) -> list[AuditLog]:
    query = select(AuditLog).where(AuditLog.actor_user_id == uuid.UUID(account["user"]["id"]))
    if action:
        query = query.where(AuditLog.action == action)
    db_session.expire_all()
    return list(db_session.scalars(query.order_by(AuditLog.id)))


def balance(client, headers) -> float:
    return get_me(client, headers)["virtual_balance"]


# --- Overview and /me ---


def test_overview_of_a_new_user(client, account):
    response = client.get(EXTRAS_URL, headers=account["headers"])

    assert response.status_code == 200
    assert response.json() == {
        "is_simulation": True,
        "balance": 100000.0,
        "active_theme": "classic",
        "themes": [
            {"id": "classic", "price_eur": None, "owned": True, "active": True},
            {"id": "winter", "price_eur": 5.0, "owned": False, "active": False},
        ],
        "packs": [
            {"id": "dp_pack_paid", "kind": "paid", "dp_amount": 1000.0, "price_eur": 2.0},
            {"id": "dp_pack_ad", "kind": "ad", "dp_amount": 1000.0, "price_eur": None},
        ],
        "ads": {
            "daily_limit": 3,
            "remaining": 3,
            "next_available_at": None,
            "min_seconds": 5,
            "reward_dp": 1000.0,
        },
    }


def test_me_returns_active_theme_and_keeps_the_other_fields(client, account):
    me = get_me(client, account["headers"])

    assert me["active_theme"] == "classic"
    assert set(me) == {
        "id", "email", "role", "virtual_balance", "total_saved_amount", "created_at", "active_theme",
    }


@pytest.mark.parametrize(
    ("method", "url"),
    [
        ("get", EXTRAS_URL),
        ("post", PACK_URL),
        ("post", AD_START_URL),
        ("post", AD_COMPLETE_URL),
        ("post", THEME_URL),
        ("put", THEME_SELECT_URL),
    ],
)
def test_every_endpoint_requires_a_token(client, method, url):
    response = client.request(
        method, url, headers={"Idempotency-Key": new_key()}, json={"ad_token": "x", "theme": "winter"}
    )

    assert response.status_code == 401
    assert error_code(response) == "UNAUTHORIZED"


# --- Paid DP pack ---


def test_paid_pack_adds_dp_and_writes_audit(client, account, db_session):
    key = new_key()
    response = buy_pack(client, account["headers"], key)

    assert response.status_code == 201, response.text
    body = response.json()
    assert body["new_balance"] == 101000.0
    assert body["dp_amount"] == 1000.0
    assert body["price_eur"] == 2.0
    assert body["currency"] == "EUR"
    assert body["payment_id"].startswith("sim_")
    assert balance(client, account["headers"]) == 101000.0

    [entry] = entries(db_session, account, "DP_PACK_PURCHASED")
    assert entry.entity_type == "user"
    assert entry.entity_id == account["user"]["id"]
    assert entry.actor_email == account["email"]
    assert entry.request_id
    assert entry.details == {
        "pack_id": "dp_pack_paid",
        "dp_amount": "1000.00",
        "price_eur": "2.00",
        "currency": "EUR",
        "payment_provider": "simulated",
        "payment_id": body["payment_id"],
        "idempotency_key": key,
        "new_balance": "101000.00",
    }


def test_paid_pack_same_key_twice_has_one_effect(client, account, db_session):
    key = new_key()
    first = buy_pack(client, account["headers"], key)
    second = buy_pack(client, account["headers"], key)

    assert (first.status_code, second.status_code) == (201, 200)
    assert second.json() == first.json()
    assert balance(client, account["headers"]) == 101000.0
    assert len(entries(db_session, account, "DP_PACK_PURCHASED")) == 1

    # Another key is another purchase
    assert buy_pack(client, account["headers"]).status_code == 201
    assert balance(client, account["headers"]) == 102000.0


def test_paid_pack_concurrent_requests_with_one_key_buy_once(account, db_session):
    headers = account["headers"]
    key = new_key()
    barrier = threading.Barrier(2)
    results: list = [None, None]

    def buy(index: int) -> None:
        with TestClient(app) as thread_client:
            barrier.wait()
            results[index] = buy_pack(thread_client, headers, key)

    threads = [threading.Thread(target=buy, args=(i,)) for i in range(2)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join(timeout=30)

    assert sorted(r.status_code for r in results) == [200, 201], [r.text for r in results]
    with TestClient(app) as check_client:
        assert balance(check_client, headers) == 101000.0
    assert len(entries(db_session, account, "DP_PACK_PURCHASED")) == 1


@pytest.mark.parametrize("headers", [{}, {"Idempotency-Key": "short"}, {"Idempotency-Key": "k" * 65}])
def test_paid_pack_needs_a_valid_idempotency_key(client, account, db_session, headers):
    response = client.post(PACK_URL, headers={**account["headers"], **headers})

    assert response.status_code == 422
    assert error_code(response) == "VALIDATION_ERROR"
    assert balance(client, account["headers"]) == 100000.0
    assert entries(db_session, account) == []


def test_paid_pack_never_takes_card_data(client, account, db_session, payment_provider):
    provider = payment_provider(RecordingProvider())
    key = new_key()
    card = {"card_number": "4242424242424242", "cvc": "123", "expiry": "12/30"}

    response = buy_pack(client, account["headers"], key, json=card)

    assert response.status_code == 201
    # The provider gets only the amount and the key
    assert provider.calls == [(Decimal("2.00"), key)]
    [entry] = entries(db_session, account, "DP_PACK_PURCHASED")
    stored = str(entry.details)
    for value in card.values():
        assert value not in stored
    assert "4242" not in response.text


def test_declined_payment_changes_nothing(client, account, db_session, payment_provider):
    payment_provider(RecordingProvider(approved=False))

    response = buy_pack(client, account["headers"])

    assert response.status_code == 402
    assert error_code(response) == "PAYMENT_DECLINED"
    assert balance(client, account["headers"]) == 100000.0
    assert entries(db_session, account) == []


def test_simulated_provider_always_approves_and_is_idempotent():
    provider = SimulatedPaymentProvider()

    first = provider.charge(Decimal("2.00"), "key-12345678")
    again = provider.charge(Decimal("2.00"), "key-12345678")
    other = provider.charge(Decimal("2.00"), "key-87654321")

    assert first.approved and other.approved
    assert first == again
    assert first.payment_id != other.payment_id
    with pytest.raises(ValueError):
        provider.charge(Decimal("0"), "key-12345678")


# --- Rewarded ad ---


def test_ad_start_returns_a_signed_short_lived_token(client, account, clock):
    response = client.post(AD_START_URL, headers=account["headers"])

    assert response.status_code == 200
    body = response.json()
    assert body["min_seconds"] == 5
    assert body["expires_in"] == 120
    assert body["reward_dp"] == 1000.0
    claims = jwt.decode(body["ad_token"], JWT_SECRET, algorithms=[ALGORITHM], options={"verify_iat": False})
    assert claims["type"] == "ad"
    assert claims["sub"] == account["user"]["id"]
    assert claims["exp"] - claims["iat"] == pytest.approx(120, abs=1)
    assert len(claims["jti"]) == 32


def test_ad_reward_after_watching(client, account, clock, db_session):
    response = watch_ad(client, account["headers"], clock, seconds=6)

    assert response.status_code == 200, response.text
    body = response.json()
    assert body["dp_amount"] == 1000.0
    assert body["new_balance"] == 101000.0
    assert body["ads"]["remaining"] == 2
    assert balance(client, account["headers"]) == 101000.0

    [entry] = entries(db_session, account, "AD_REWARD_GRANTED")
    assert entry.details["pack_id"] == "dp_pack_ad"
    assert entry.details["dp_amount"] == "1000.00"
    assert entry.details["watched_seconds"] == 6.0
    assert entry.details["new_balance"] == "101000.00"
    assert len(entry.details["jti"]) == 32
    # The token itself is not stored
    assert "ad_token" not in entry.details


@pytest.mark.parametrize(("seconds", "status"), [(0, 400), (3.9, 400), (4.1, 200), (5, 200)])
def test_ad_minimum_watch_time_with_one_second_tolerance(client, account, clock, seconds, status):
    response = watch_ad(client, account["headers"], clock, seconds=seconds)

    assert response.status_code == status, response.text
    if status == 400:
        assert error_code(response) == "AD_TOO_EARLY"
        assert response.json()["error"]["details"]["retry_after_seconds"] >= 1
        assert balance(client, account["headers"]) == 100000.0


def test_too_early_token_still_works_later(client, account, clock):
    token = start_ad(client, account["headers"])
    clock.advance(2)
    assert error_code(complete_ad(client, account["headers"], token)) == "AD_TOO_EARLY"

    clock.advance(4)
    assert complete_ad(client, account["headers"], token).status_code == 200


def test_ad_token_cannot_be_used_twice(client, account, clock, db_session):
    token = start_ad(client, account["headers"])
    clock.advance(6)
    assert complete_ad(client, account["headers"], token).status_code == 200

    again = complete_ad(client, account["headers"], token)

    assert again.status_code == 400
    assert error_code(again) == "AD_TOKEN_INVALID"
    assert balance(client, account["headers"]) == 101000.0
    assert len(entries(db_session, account, "AD_REWARD_GRANTED")) == 1


def test_ad_token_of_another_user_is_rejected(client, register_and_login, clock, db_session):
    owner = register_and_login()
    other = register_and_login()
    token = start_ad(client, owner["headers"])
    clock.advance(6)

    response = complete_ad(client, other["headers"], token)

    assert response.status_code == 400
    assert error_code(response) == "AD_TOKEN_INVALID"
    assert balance(client, other["headers"]) == 100000.0
    assert entries(db_session, other) == []
    # The owner can still use it
    assert complete_ad(client, owner["headers"], token).status_code == 200


def test_expired_ad_token_is_rejected(client, account, clock):
    token = start_ad(client, account["headers"])
    clock.advance(121)

    response = complete_ad(client, account["headers"], token)

    assert response.status_code == 400
    assert error_code(response) == "AD_TOKEN_INVALID"


def _sign(claims: dict, secret: str = JWT_SECRET) -> str:
    return jwt.encode(claims, secret, algorithm=ALGORITHM)


def test_forged_or_wrong_tokens_are_rejected(client, account, clock):
    user_id = account["user"]["id"]
    now = clock.now.timestamp()
    good = {"type": "ad", "sub": user_id, "iat": now - 10, "exp": now + 100, "jti": uuid.uuid4().hex}
    tokens = [
        "not-a-jwt",
        account["access_token"],  # an access token is not an ad session
        _sign({**good, "type": "access"}),
        _sign(good, secret="another-secret-that-is-long-enough-for-hs256"),
        _sign({key: value for key, value in good.items() if key != "jti"}),
        _sign({**good, "iat": "yesterday"}),
    ]

    for token in tokens:
        response = complete_ad(client, account["headers"], token)
        assert response.status_code == 400, token
        assert error_code(response) == "AD_TOKEN_INVALID"
    assert balance(client, account["headers"]) == 100000.0


def test_ad_token_is_not_an_access_token(client, account):
    token = start_ad(client, account["headers"])

    assert client.get("/api/auth/me", headers=bearer(token)).status_code == 401


def test_at_most_three_ad_rewards_per_day(client, account, clock):
    headers = account["headers"]
    # Four sessions started while rewards are still available
    tokens = [start_ad(client, headers) for _ in range(4)]
    clock.advance(6)
    for token in tokens[:3]:
        assert complete_ad(client, headers, token).status_code == 200

    fourth = complete_ad(client, headers, tokens[3])

    assert fourth.status_code == 429
    assert error_code(fourth) == "AD_LIMIT_REACHED"
    next_at = datetime.fromisoformat(fourth.json()["error"]["details"]["next_available_at"])
    assert timedelta(hours=23, minutes=59) < next_at - datetime.now(timezone.utc) <= timedelta(hours=24)
    assert balance(client, headers) == 103000.0

    ads = client.get(EXTRAS_URL, headers=headers).json()["ads"]
    assert ads["remaining"] == 0
    assert ads["next_available_at"] == fourth.json()["error"]["details"]["next_available_at"]

    # No new session either
    start = client.post(AD_START_URL, headers=headers)
    assert start.status_code == 429
    assert error_code(start) == "AD_LIMIT_REACHED"


def _past_reward(db_session, account, hours_ago: float) -> datetime:
    created_at = datetime.now(timezone.utc) - timedelta(hours=hours_ago)
    db_session.add(
        AuditLog(
            actor_user_id=uuid.UUID(account["user"]["id"]),
            actor_email=account["email"],
            action="AD_REWARD_GRANTED",
            entity_type="user",
            entity_id=account["user"]["id"],
            details={"jti": uuid.uuid4().hex},
            created_at=created_at,
        )
    )
    db_session.commit()
    return created_at


def test_ad_limit_is_a_sliding_24_hour_window(client, account, clock, db_session):
    headers = account["headers"]
    for hours_ago in (30, 25):
        _past_reward(db_session, account, hours_ago)
    assert client.get(EXTRAS_URL, headers=headers).json()["ads"]["remaining"] == 3

    oldest_in_window = _past_reward(db_session, account, 23)
    _past_reward(db_session, account, 2)
    assert client.get(EXTRAS_URL, headers=headers).json()["ads"]["remaining"] == 1
    assert watch_ad(client, headers, clock).status_code == 200

    ads = client.get(EXTRAS_URL, headers=headers).json()["ads"]
    assert ads["remaining"] == 0
    # Free again when the reward from 23 hours ago leaves the window
    assert datetime.fromisoformat(ads["next_available_at"]) == oldest_in_window + timedelta(hours=24)


# --- Themes ---


def test_buy_and_select_winter_theme(client, account, db_session):
    headers = account["headers"]
    key = new_key()

    bought = buy_theme(client, headers, key)

    assert bought.status_code == 201, bought.text
    body = bought.json()
    # Paid with the simulated card: the DP balance does not change
    assert body == {
        "active_theme": "classic",
        "owned_themes": ["classic", "winter"],
        "new_balance": 100000.0,
        "theme": "winter",
        "price_eur": 5.0,
        "currency": "EUR",
        "payment_id": body["payment_id"],
    }
    assert body["payment_id"].startswith("sim_")
    [purchase] = entries(db_session, account, "THEME_PURCHASED")
    assert purchase.request_id
    assert purchase.details == {
        "theme": "winter",
        "price_eur": "5.00",
        "currency": "EUR",
        "payment_provider": "simulated",
        "payment_id": body["payment_id"],
        "idempotency_key": key,
    }

    selected = client.put(THEME_SELECT_URL, json={"theme": "winter"}, headers=headers)

    assert selected.status_code == 200
    assert selected.json()["active_theme"] == "winter"
    assert get_me(client, headers)["active_theme"] == "winter"
    overview = client.get(EXTRAS_URL, headers=headers).json()
    assert overview["themes"][1] == {"id": "winter", "price_eur": 5.0, "owned": True, "active": True}
    [change] = entries(db_session, account, "THEME_CHANGED")
    assert change.details == {"from": "classic", "to": "winter"}

    back = client.put(THEME_SELECT_URL, json={"theme": "classic"}, headers=headers)
    assert back.json()["active_theme"] == "classic"
    assert len(entries(db_session, account, "THEME_CHANGED")) == 2


def test_theme_purchase_same_key_twice_has_one_effect(client, account, db_session):
    key = new_key()
    first = buy_theme(client, account["headers"], key)
    second = buy_theme(client, account["headers"], key)

    assert (first.status_code, second.status_code) == (201, 200)
    assert second.json() == first.json()
    assert balance(client, account["headers"]) == 100000.0
    assert len(entries(db_session, account, "THEME_PURCHASED")) == 1


def test_owned_theme_cannot_be_bought_again(client, account, payment_provider):
    assert buy_theme(client, account["headers"]).status_code == 201
    provider = payment_provider(RecordingProvider())

    again = buy_theme(client, account["headers"])

    assert again.status_code == 409
    assert error_code(again) == "THEME_ALREADY_OWNED"
    # Nothing is charged for a theme the user already has
    assert provider.calls == []
    assert balance(client, account["headers"]) == 100000.0


def test_theme_needs_no_dp(client, account, db_session):
    # The theme is paid with the test card, so an empty DP balance does not matter
    user = db_session.get(User, uuid.UUID(account["user"]["id"]))
    user.virtual_balance = Decimal("0.00")
    db_session.commit()

    response = buy_theme(client, account["headers"])

    assert response.status_code == 201, response.text
    assert balance(client, account["headers"]) == 0.0
    assert response.json()["owned_themes"] == ["classic", "winter"]


def test_theme_purchase_never_takes_card_data(client, account, db_session, payment_provider):
    provider = payment_provider(RecordingProvider())
    key = new_key()
    card = {"card_number": "4242424242424242", "cvc": "123", "expiry": "12/30"}

    response = buy_theme(client, account["headers"], key, json=card)

    assert response.status_code == 201
    # The provider gets only the theme price and the key
    assert provider.calls == [(Decimal("5.00"), key)]
    [entry] = entries(db_session, account, "THEME_PURCHASED")
    stored = str(entry.details)
    for value in card.values():
        assert value not in stored
    assert "4242" not in response.text


def test_declined_theme_payment_changes_nothing(client, account, db_session, payment_provider):
    payment_provider(RecordingProvider(approved=False))

    response = buy_theme(client, account["headers"])

    assert response.status_code == 402
    assert error_code(response) == "PAYMENT_DECLINED"
    assert balance(client, account["headers"]) == 100000.0
    db_session.expire_all()
    assert db_session.get(User, uuid.UUID(account["user"]["id"])).owned_themes == []
    assert entries(db_session, account) == []


@pytest.mark.parametrize("headers", [{}, {"Idempotency-Key": "short"}])
def test_theme_purchase_needs_a_valid_idempotency_key(client, account, db_session, headers):
    response = client.post(THEME_URL, headers={**account["headers"], **headers})

    assert response.status_code == 422
    assert error_code(response) == "VALIDATION_ERROR"
    assert entries(db_session, account) == []


def test_replayed_theme_purchase_from_before_the_card_payment(client, account, db_session):
    # A purchase recorded when the theme was bought for DP: the replay still answers
    user = db_session.get(User, uuid.UUID(account["user"]["id"]))
    user.owned_themes = ["winter"]
    key = new_key()
    db_session.add(
        AuditLog(
            actor_user_id=user.id,
            actor_email=user.email,
            action="THEME_PURCHASED",
            entity_type="user",
            entity_id=str(user.id),
            details={"theme": "winter", "price_dp": "1500.00", "idempotency_key": key},
        )
    )
    db_session.commit()

    response = buy_theme(client, account["headers"], key)

    assert response.status_code == 200
    body = response.json()
    assert body["theme"] == "winter"
    assert body["price_eur"] is None
    assert body["payment_id"] is None
    assert body["owned_themes"] == ["classic", "winter"]


def test_select_theme_that_is_not_owned(client, account, db_session):
    response = client.put(THEME_SELECT_URL, json={"theme": "winter"}, headers=account["headers"])

    assert response.status_code == 409
    assert error_code(response) == "THEME_NOT_OWNED"
    assert get_me(client, account["headers"])["active_theme"] == "classic"
    assert entries(db_session, account) == []


@pytest.mark.parametrize("theme", ["summer", "", "WINTER"])
def test_select_unknown_theme_is_a_validation_error(client, account, theme):
    response = client.put(THEME_SELECT_URL, json={"theme": theme}, headers=account["headers"])

    assert response.status_code == 422
    assert error_code(response) == "VALIDATION_ERROR"


def test_selecting_the_active_theme_again_writes_nothing(client, account, db_session):
    response = client.put(THEME_SELECT_URL, json={"theme": "classic"}, headers=account["headers"])

    assert response.status_code == 200
    assert response.json()["active_theme"] == "classic"
    assert entries(db_session, account) == []


@pytest.mark.parametrize(
    ("url", "status", "code"),
    [
        ("/api/extras/themes/summer/purchase", 404, "THEME_NOT_FOUND"),
        ("/api/extras/themes/classic/purchase", 409, "THEME_ALREADY_OWNED"),
    ],
)
def test_buying_unknown_or_free_theme(client, account, url, status, code):
    response = buy_theme(client, account["headers"], url=url)

    assert response.status_code == status
    assert error_code(response) == code
    assert balance(client, account["headers"]) == 100000.0


# --- Balance, savings and audit across a series of operations ---


def test_extras_do_not_change_savings_or_orders(client, account, clock, make_product):
    headers = account["headers"]
    product = make_product(price="500.00")
    assert place_order(client, headers, [item(product)]).status_code == 201
    before = client.get("/api/analytics/savings", headers=headers).json()

    assert buy_pack(client, headers).status_code == 201
    assert watch_ad(client, headers, clock).status_code == 200
    assert buy_theme(client, headers).status_code == 201

    after = client.get("/api/analytics/savings", headers=headers).json()
    # The theme is paid with the test card: only the two DP rewards change the balance
    assert after["current_balance"] == before["current_balance"] + 1000 + 1000
    assert {k: v for k, v in after.items() if k != "current_balance"} == {
        k: v for k, v in before.items() if k != "current_balance"
    }
    assert after["total_saved"] == 500.0
    assert after["orders_count"] == 1
    assert get_me(client, headers)["total_saved_amount"] == 500.0
    assert client.get("/api/orders", headers=headers).json()["total"] == 1


def test_balance_after_a_series_of_operations(client, account, clock, make_product, db_session):
    headers = account["headers"]
    pack_key = new_key()

    assert buy_pack(client, headers, pack_key).status_code == 201  # +1000
    assert buy_pack(client, headers, pack_key).status_code == 200  # repeat: nothing
    assert watch_ad(client, headers, clock).status_code == 200  # +1000
    assert watch_ad(client, headers, clock, seconds=1).status_code == 400  # too early
    assert buy_theme(client, headers).status_code == 201  # card payment, no DP
    assert buy_theme(client, headers).status_code == 409  # already owned
    assert client.put(THEME_SELECT_URL, json={"theme": "winter"}, headers=headers).status_code == 200
    product = make_product(price="500.00")
    assert place_order(client, headers, [item(product)]).status_code == 201  # -500

    me = get_me(client, headers)
    assert me["virtual_balance"] == 101500.0
    assert me["total_saved_amount"] == 500.0
    assert me["active_theme"] == "winter"

    actions = [entry.action for entry in entries(db_session, account)]
    assert actions == [
        "DP_PACK_PURCHASED",
        "AD_REWARD_GRANTED",
        "THEME_PURCHASED",
        "THEME_CHANGED",
        "ORDER_CREATED",
    ]
    balances = [entry.details["new_balance"] for entry in entries(db_session, account)[:2]]
    assert balances == ["101000.00", "102000.00"]
    [theme_entry] = entries(db_session, account, "THEME_PURCHASED")
    assert theme_entry.details["price_eur"] == "5.00"
    # No secret in any Extras audit entry
    for entry in entries(db_session, account):
        if entry.action in EXTRAS_ACTIONS:
            assert JWT_SECRET not in str(entry.details)
            assert "token" not in " ".join(entry.details)
