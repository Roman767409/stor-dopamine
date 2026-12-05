import uuid
from collections.abc import Collection
from datetime import datetime
from typing import NamedTuple

from sqlalchemy import case, func, select
from sqlalchemy.orm import Session, joinedload

from app.models import Order, OrderItem, Product

# Read-only queries for the home page recommendations.


class RankedProduct(NamedTuple):
    product: Product
    recent_sales: int  # units sold since the popularity window start
    total_sales: int  # units sold over the whole history


# Distinct (product_id, category_id) pairs the user has ever ordered.
# Inactive products count too: the purchase still says what the user likes.
def purchased_products(db: Session, user_id: uuid.UUID) -> list[tuple[uuid.UUID, int]]:
    rows = db.execute(
        select(Product.id, Product.category_id)
        .join(OrderItem, OrderItem.product_id == Product.id)
        .join(Order, Order.id == OrderItem.order_id)
        .where(Order.user_id == user_id)
        .distinct()
    ).all()
    return [(product_id, category_id) for product_id, category_id in rows]


# product_id -> category_id for the given ids that exist and are active
def active_categories(
    db: Session, product_ids: Collection[uuid.UUID]
) -> dict[uuid.UUID, int]:
    if not product_ids:
        return {}
    rows = db.execute(
        select(Product.id, Product.category_id).where(
            Product.id.in_(list(product_ids)), Product.is_active.is_(True)
        )
    ).all()
    return {product_id: category_id for product_id, category_id in rows}


# Active products ranked in one query.
# Order: category weight desc (only if weights are given; then only those
# categories are returned), units sold since `since` desc, units sold over the
# whole history desc, created_at desc, id asc. The id makes ties deterministic.
def ranked_products(
    db: Session,
    *,
    since: datetime,
    limit: int,
    exclude_ids: Collection[uuid.UUID] = (),
    category_weights: dict[int, int] | None = None,
) -> list[RankedProduct]:
    sales = (
        select(
            OrderItem.product_id.label("product_id"),
            func.sum(
                case((Order.created_at >= since, OrderItem.quantity), else_=0)
            ).label("recent"),
            func.sum(OrderItem.quantity).label("total"),
        )
        .join(Order, Order.id == OrderItem.order_id)
        .group_by(OrderItem.product_id)
        .subquery()
    )
    recent = func.coalesce(sales.c.recent, 0)
    total = func.coalesce(sales.c.total, 0)

    query = (
        select(Product, recent, total)
        .options(joinedload(Product.category))
        .outerjoin(sales, sales.c.product_id == Product.id)
        .where(Product.is_active.is_(True))
    )
    if exclude_ids:
        query = query.where(Product.id.not_in(list(exclude_ids)))

    order_by = []
    if category_weights is not None:
        query = query.where(Product.category_id.in_(list(category_weights)))
        weight = case(category_weights, value=Product.category_id, else_=0)
        order_by.append(weight.desc())
    order_by += [
        recent.desc(),
        total.desc(),
        Product.created_at.desc(),
        Product.id.asc(),
    ]

    rows = db.execute(query.order_by(*order_by).limit(limit)).all()
    return [RankedProduct(p, int(r), int(t)) for p, r, t in rows]
