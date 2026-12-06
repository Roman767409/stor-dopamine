"""Home page recommendations: simple, explainable rules, no machine learning.

Popular (guests and users without signals): units sold in the last 30 days,
then units sold over the whole history, then the newest active products.

Personalized (signed-in user with signals): every category gets a weight from
the user's signals; products of weighted categories come first, the rest is
filled with popular products. Cart, favorites and comparison live in the
browser, so their ids come from the client.
"""

import uuid
from collections import defaultdict
from datetime import datetime, timedelta, timezone

from sqlalchemy.orm import Session

from app.core.lang import DEFAULT_LANG, localized
from app.models import Product, User
from app.repositories import recommendation_repository
from app.repositories.recommendation_repository import RankedProduct
from app.services.product_service import product_to_dict

POPULAR_WINDOW_DAYS = 30

# Signal kinds from strongest to weakest; the first present one is the reason
SIGNALS = ("purchased", "favorite", "compared", "cart")
SIGNAL_WEIGHTS = {"purchased": 3, "favorite": 2, "compared": 2, "cart": 1}


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def get_recommendations(
    db: Session,
    user: User | None,
    *,
    limit: int,
    favorite_ids: list[uuid.UUID],
    compare_ids: list[uuid.UUID],
    cart_ids: list[uuid.UUID],
    lang: str = DEFAULT_LANG,
) -> dict:
    since = _utc_now() - timedelta(days=POPULAR_WINDOW_DAYS)

    # Guests get only the popular list; client ids are not used for them
    if user is None:
        return _popular_response(db, since, limit, lang)

    weights, signals, owned_ids = _category_signals(
        db, user.id, favorite_ids, compare_ids, cart_ids
    )
    if not weights:
        return _popular_response(db, since, limit, lang)

    # Products the user already bought or has in the browser lists are skipped
    personal = recommendation_repository.ranked_products(
        db,
        since=since,
        limit=limit,
        exclude_ids=owned_ids,
        category_weights=weights,
    )
    items = [
        _item(row.product, _category_reason(signals[row.product.category_id]), lang)
        for row in personal
    ]

    # Not enough candidates: fill with popular products, no duplicates
    if len(items) < limit:
        taken = owned_ids | {row.product.id for row in personal}
        filler = recommendation_repository.ranked_products(
            db, since=since, limit=limit - len(items), exclude_ids=taken
        )
        items += [_item(row.product, _popular_reason(row), lang) for row in filler]

    return {"strategy": "personalized", "items": items}


# Category weights, the signal kinds per category and the ids to exclude.
# Client ids that are unknown or inactive are ignored; repeated ids inside one
# list were already dropped while parsing.
def _category_signals(
    db: Session,
    user_id: uuid.UUID,
    favorite_ids: list[uuid.UUID],
    compare_ids: list[uuid.UUID],
    cart_ids: list[uuid.UUID],
) -> tuple[dict[int, int], dict[int, set[str]], set[uuid.UUID]]:
    weights: dict[int, int] = defaultdict(int)
    signals: dict[int, set[str]] = defaultdict(set)

    purchased = recommendation_repository.purchased_products(db, user_id)
    for _, category_id in purchased:
        weights[category_id] += SIGNAL_WEIGHTS["purchased"]
        signals[category_id].add("purchased")

    client_lists = (
        ("favorite", favorite_ids),
        ("compared", compare_ids),
        ("cart", cart_ids),
    )
    client_ids = {pid for _, ids in client_lists for pid in ids}
    active = recommendation_repository.active_categories(db, client_ids)
    for kind, ids in client_lists:
        for product_id in ids:
            category_id = active.get(product_id)
            if category_id is None:
                continue
            weights[category_id] += SIGNAL_WEIGHTS[kind]
            signals[category_id].add(kind)

    owned_ids = client_ids | {product_id for product_id, _ in purchased}
    return dict(weights), signals, owned_ids


# Up to `limit` active products in the popular order (no user data involved)
def popular_products(db: Session, limit: int) -> list[Product]:
    since = _utc_now() - timedelta(days=POPULAR_WINDOW_DAYS)
    rows = recommendation_repository.ranked_products(db, since=since, limit=limit)
    return [row.product for row in rows]


def _popular_response(db: Session, since: datetime, limit: int, lang: str) -> dict:
    rows = recommendation_repository.ranked_products(db, since=since, limit=limit)
    return {
        "strategy": "popular",
        "items": [_item(row.product, _popular_reason(row), lang) for row in rows],
    }


# Sold at least once (in the window or ever) -> popular, otherwise -> new
def _popular_reason(row: RankedProduct) -> str:
    return "popular" if row.total_sales > 0 else "new"


def _category_reason(kinds: set[str]) -> str:
    strongest = next(kind for kind in SIGNALS if kind in kinds)
    return f"category_{strongest}"


# Catalog list fields + reason; reason_category is set for category_* reasons
def _item(product, reason: str, lang: str) -> dict:
    item = product_to_dict(product, lang)
    item["reason"] = reason
    item["reason_category"] = (
        item["category"] if reason.startswith("category_") else None
    )
    return item
