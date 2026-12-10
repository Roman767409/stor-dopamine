"""Extras: DP packs, a rewarded "ad" and a paid UI theme (a monetization simulation).

Every operation that changes the balance or the themes locks the user row
(SELECT ... FOR UPDATE), writes an audit entry and commits both in one transaction,
like checkout. No new tables: themes live in users.active_theme / owned_themes, and
the audit log is the history used for idempotency keys, used ad tokens and the
ad limit. None of this touches orders or users.total_saved_amount, so the savings
dashboard does not change.
"""

import math
import uuid
from datetime import datetime, timedelta, timezone
from decimal import Decimal

import jwt
from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.auth import ALGORITHM, JWT_SECRET
from app.models import User
from app.repositories import audit_repository, user_repository
from app.services import audit_service
from app.services.extras_catalog import (
    AD_CLOCK_SKEW_SECONDS,
    AD_DAILY_LIMIT,
    AD_MIN_SECONDS,
    AD_PACK,
    AD_TOKEN_TTL_SECONDS,
    AD_WINDOW,
    DEFAULT_THEME,
    PACKS,
    PAID_PACK,
    THEME_IDS,
    THEMES,
)
from app.services.payments import PaymentProvider

# Audit actions
DP_PACK_PURCHASED = "DP_PACK_PURCHASED"
AD_REWARD_GRANTED = "AD_REWARD_GRANTED"
THEME_PURCHASED = "THEME_PURCHASED"
THEME_CHANGED = "THEME_CHANGED"

AD_TOKEN_TYPE = "ad"
AD_TOKEN_CLAIMS = ["type", "sub", "iat", "exp", "jti"]
CURRENCY = "EUR"


# Current time; one clock for issuing and checking ad tokens (patched in tests)
def _now() -> datetime:
    return datetime.now(timezone.utc)


def _error(status_code: int, code: str, message: str, details=None) -> HTTPException:
    detail = {"code": code, "message": message}
    if details is not None:
        detail["details"] = details
    return HTTPException(status_code=status_code, detail=detail)


# Exact decimal text for audit details (no float rounding in the permanent log)
def _amount(value: Decimal) -> str:
    return str(value.quantize(Decimal("0.01")))


# Themes the user may activate: the free one plus the bought ones, in catalog order
def owned_theme_ids(user: User) -> list[str]:
    owned = {DEFAULT_THEME, *(user.owned_themes or [])}
    return [theme_id for theme_id in THEME_IDS if theme_id in owned]


# --- Ad limit ---


# Ad reward state from the reward times in the current window (oldest first):
# how many are left and, when none are, the moment the oldest one leaves the window
def _ad_state(reward_times: list[datetime]) -> dict:
    remaining = max(AD_DAILY_LIMIT - len(reward_times), 0)
    next_available_at = None
    if remaining == 0:
        # The slot frees up when enough of the oldest rewards are 24 h old
        oldest_blocking = reward_times[len(reward_times) - AD_DAILY_LIMIT]
        next_available_at = (oldest_blocking + AD_WINDOW).isoformat()
    return {
        "daily_limit": AD_DAILY_LIMIT,
        "remaining": remaining,
        "next_available_at": next_available_at,
        "min_seconds": AD_MIN_SECONDS,
        "reward_dp": AD_PACK.dp_amount,
    }


def _ad_reward_times(db: Session, user_id: uuid.UUID) -> list[datetime]:
    return audit_repository.user_entry_times_since(db, user_id, AD_REWARD_GRANTED, AD_WINDOW)


def _limit_reached(state: dict) -> HTTPException:
    return _error(
        429,
        "AD_LIMIT_REACHED",
        f"At most {AD_DAILY_LIMIT} ad rewards in 24 hours",
        details={"next_available_at": state["next_available_at"]},
    )


# --- Overview ---


# Catalog with the user's state: owned and active themes, ad rewards left
def get_overview(db: Session, user: User) -> dict:
    owned = owned_theme_ids(user)
    return {
        "is_simulation": True,
        "balance": user.virtual_balance,
        "active_theme": user.active_theme,
        "themes": [
            {
                "id": theme_id,
                "price_eur": THEMES[theme_id].price_eur if theme_id in THEMES else None,
                "owned": theme_id in owned,
                "active": theme_id == user.active_theme,
            }
            for theme_id in THEME_IDS
        ],
        "packs": [
            {
                "id": pack.id,
                "kind": pack.kind,
                "dp_amount": pack.dp_amount,
                "price_eur": pack.price_eur,
            }
            for pack in PACKS
        ],
        "ads": _ad_state(_ad_reward_times(db, user.id)),
    }


# --- Paid DP pack ---


def _pack_result(entry, balance: Decimal) -> dict:
    return {
        "pack_id": PAID_PACK.id,
        "dp_amount": PAID_PACK.dp_amount,
        "price_eur": PAID_PACK.price_eur,
        "currency": CURRENCY,
        "payment_id": entry.details["payment_id"],
        "new_balance": balance,
    }


# Buys the paid pack: simulated charge, then +DP and the audit entry in one
# transaction. Returns (result, created); a repeated Idempotency-Key returns the
# first purchase with the current balance and changes nothing.
def purchase_paid_pack(
    db: Session,
    user_id: uuid.UUID,
    idempotency_key: str,
    provider: PaymentProvider,
    request_id: str | None = None,
) -> tuple[dict, bool]:
    match = {"idempotency_key": idempotency_key}
    existing = audit_repository.find_user_entry(db, user_id, DP_PACK_PURCHASED, match)
    if existing is not None:
        return _pack_result(existing, db.get(User, user_id).virtual_balance), False

    # Charged before the row lock (a real provider is a network call). The provider
    # is idempotent by the same key, so a retry after a failure below never charges
    # twice. Only the amount and the key are sent: no card data exists here.
    payment = provider.charge(PAID_PACK.price_eur, idempotency_key)
    if not payment.approved:
        raise _error(402, "PAYMENT_DECLINED", "The payment was declined")

    try:
        user = user_repository.get_for_update(db, user_id)
        # Re-check under the lock: a concurrent request with the same key may have won
        existing = audit_repository.find_user_entry(db, user_id, DP_PACK_PURCHASED, match)
        if existing is not None:
            db.rollback()
            return _pack_result(existing, db.get(User, user_id).virtual_balance), False

        user.virtual_balance += PAID_PACK.dp_amount
        entry = audit_service.record(
            db,
            actor=user,
            action=DP_PACK_PURCHASED,
            entity_type="user",
            entity_id=user.id,
            request_id=request_id,
            details={
                "pack_id": PAID_PACK.id,
                "dp_amount": _amount(PAID_PACK.dp_amount),
                "price_eur": _amount(PAID_PACK.price_eur),
                "currency": CURRENCY,
                "payment_provider": payment.provider,
                "payment_id": payment.payment_id,
                "idempotency_key": idempotency_key,
                "new_balance": _amount(user.virtual_balance),
            },
        )
        db.commit()
    except Exception:
        db.rollback()
        raise
    db.refresh(user)
    return _pack_result(entry, user.virtual_balance), True


# --- Theme purchase and selection ---


def _theme_result(user: User) -> dict:
    return {
        "active_theme": user.active_theme,
        "owned_themes": owned_theme_ids(user),
        "new_balance": user.virtual_balance,
    }


# Result of a theme purchase: the current state and the payment of the audit entry.
# Entries from before the card payment (themes bought for DP) have no EUR price.
def _theme_purchase_result(entry, user: User) -> dict:
    price = entry.details.get("price_eur")
    return {
        **_theme_result(user),
        "theme": entry.details.get("theme"),
        "price_eur": Decimal(price) if price is not None else None,
        "currency": CURRENCY,
        "payment_id": entry.details.get("payment_id"),
    }


# Buys a theme with a simulated card payment, like the paid pack: the charge comes
# first, then the theme and the audit entry in one transaction. No DP are spent.
# Returns (result, created); a repeated Idempotency-Key returns the first purchase
# with the current state and changes nothing.
def purchase_theme(
    db: Session,
    user_id: uuid.UUID,
    theme_id: str,
    idempotency_key: str,
    provider: PaymentProvider,
    request_id: str | None = None,
) -> tuple[dict, bool]:
    if theme_id == DEFAULT_THEME:
        raise _error(409, "THEME_ALREADY_OWNED", "The classic theme is free and always owned")
    theme = THEMES.get(theme_id)
    if theme is None:
        raise _error(404, "THEME_NOT_FOUND", "Theme not found")

    match = {"idempotency_key": idempotency_key}
    existing = audit_repository.find_user_entry(db, user_id, THEME_PURCHASED, match)
    if existing is not None:
        return _theme_purchase_result(existing, db.get(User, user_id)), False

    # Nothing is charged for a theme the user already has
    if theme.id in (db.get(User, user_id).owned_themes or []):
        raise _error(409, "THEME_ALREADY_OWNED", "This theme is already owned")

    # Charged before the row lock, as for the paid pack: the provider is idempotent by
    # the same key, so a retry never charges twice. No card data exists here.
    payment = provider.charge(theme.price_eur, idempotency_key)
    if not payment.approved:
        raise _error(402, "PAYMENT_DECLINED", "The payment was declined")

    try:
        user = user_repository.get_for_update(db, user_id)
        # Re-check under the lock: a concurrent request with the same key may have won
        existing = audit_repository.find_user_entry(db, user_id, THEME_PURCHASED, match)
        if existing is not None:
            db.rollback()
            return _theme_purchase_result(existing, db.get(User, user_id)), False
        # A parallel purchase with another key may have won as well
        if theme.id in (user.owned_themes or []):
            raise _error(409, "THEME_ALREADY_OWNED", "This theme is already owned")

        # A new list, so SQLAlchemy sees the JSONB change
        user.owned_themes = [*(user.owned_themes or []), theme.id]
        entry = audit_service.record(
            db,
            actor=user,
            action=THEME_PURCHASED,
            entity_type="user",
            entity_id=user.id,
            request_id=request_id,
            details={
                "theme": theme.id,
                "price_eur": _amount(theme.price_eur),
                "currency": CURRENCY,
                "payment_provider": payment.provider,
                "payment_id": payment.payment_id,
                "idempotency_key": idempotency_key,
            },
        )
        db.commit()
    except Exception:
        db.rollback()
        raise
    db.refresh(user)
    return _theme_purchase_result(entry, user), True


# Selects one of the owned themes; choosing the active one again changes nothing
def set_active_theme(
    db: Session, user_id: uuid.UUID, theme_id: str, request_id: str | None = None
) -> dict:
    try:
        user = user_repository.get_for_update(db, user_id)
        if theme_id not in owned_theme_ids(user):
            raise _error(409, "THEME_NOT_OWNED", "Buy this theme before selecting it")
        if user.active_theme != theme_id:
            previous = user.active_theme
            user.active_theme = theme_id
            audit_service.record(
                db,
                actor=user,
                action=THEME_CHANGED,
                entity_type="user",
                entity_id=user.id,
                request_id=request_id,
                details={"from": previous, "to": theme_id},
            )
        db.commit()
    except Exception:
        db.rollback()
        raise
    db.refresh(user)
    return _theme_result(user)


# --- Rewarded ad ---


# Starts an ad session: a signed short-lived token, nothing is stored.
# Refused early when no reward is left, so nobody watches an ad for nothing.
def start_ad(db: Session, user: User) -> dict:
    state = _ad_state(_ad_reward_times(db, user.id))
    if state["remaining"] == 0:
        raise _limit_reached(state)

    now = _now()
    payload = {
        "type": AD_TOKEN_TYPE,
        "sub": str(user.id),
        # Fractional seconds: the minimum watch time is checked precisely
        "iat": now.timestamp(),
        "exp": int(now.timestamp()) + AD_TOKEN_TTL_SECONDS,
        "jti": uuid.uuid4().hex,
    }
    return {
        "ad_token": jwt.encode(payload, JWT_SECRET, algorithm=ALGORITHM),
        "min_seconds": AD_MIN_SECONDS,
        "expires_in": AD_TOKEN_TTL_SECONDS,
        "reward_dp": AD_PACK.dp_amount,
    }


def _invalid_token(message: str) -> HTTPException:
    return _error(400, "AD_TOKEN_INVALID", message)


# Signature, token type and claim types. exp and iat are checked by the caller
# with _now(), the same clock that issued the token.
def _decode_ad_token(token: str) -> dict:
    try:
        claims = jwt.decode(
            token,
            JWT_SECRET,
            algorithms=[ALGORITHM],
            options={"require": AD_TOKEN_CLAIMS, "verify_exp": False, "verify_iat": False},
        )
    except jwt.PyJWTError:
        raise _invalid_token("Invalid ad token") from None
    numeric = all(
        isinstance(claims[name], (int, float)) and not isinstance(claims[name], bool)
        for name in ("iat", "exp")
    )
    texts = all(isinstance(claims[name], str) for name in ("sub", "jti"))
    if claims["type"] != AD_TOKEN_TYPE or not numeric or not texts:
        raise _invalid_token("Invalid ad token")
    return claims


# Grants the ad reward for a valid, finished, unused session token of this user,
# within the limit: +DP and the audit entry in one transaction
def complete_ad(
    db: Session, user_id: uuid.UUID, token: str, request_id: str | None = None
) -> dict:
    claims = _decode_ad_token(token)
    if claims["sub"] != str(user_id):
        raise _invalid_token("The ad token belongs to another user")

    now = _now().timestamp()
    if now >= claims["exp"]:
        raise _invalid_token("The ad token has expired")
    watched = now - claims["iat"]
    if watched < AD_MIN_SECONDS - AD_CLOCK_SKEW_SECONDS:
        raise _error(
            400,
            "AD_TOO_EARLY",
            f"Watch the ad for at least {AD_MIN_SECONDS} seconds",
            details={"retry_after_seconds": math.ceil(AD_MIN_SECONDS - watched)},
        )

    try:
        # The lock serializes this user's completions, so the used-token and limit
        # checks below cannot race
        user = user_repository.get_for_update(db, user_id)
        jti = claims["jti"]
        if audit_repository.find_user_entry(db, user_id, AD_REWARD_GRANTED, {"jti": jti}):
            raise _invalid_token("The ad token was already used")
        state = _ad_state(_ad_reward_times(db, user_id))
        if state["remaining"] == 0:
            raise _limit_reached(state)

        user.virtual_balance += AD_PACK.dp_amount
        audit_service.record(
            db,
            actor=user,
            action=AD_REWARD_GRANTED,
            entity_type="user",
            entity_id=user.id,
            request_id=request_id,
            details={
                "pack_id": AD_PACK.id,
                "dp_amount": _amount(AD_PACK.dp_amount),
                "jti": jti,
                "watched_seconds": round(watched, 1),
                "new_balance": _amount(user.virtual_balance),
            },
        )
        db.commit()
    except Exception:
        db.rollback()
        raise
    db.refresh(user)
    return {
        "dp_amount": AD_PACK.dp_amount,
        "new_balance": user.virtual_balance,
        "ads": _ad_state(_ad_reward_times(db, user_id)),
    }
