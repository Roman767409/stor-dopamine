"""Read-only SQL aggregates for the admin sales analytics (summary, products,
insights, forecast, export).

Every function is one SELECT with GROUP BY / FILTER, so the cost does not grow
with the number of products (no N+1). Periods are half-open: start <= created_at < end.
Revenue is quantity * price_at_purchase, the price snapshot taken at checkout.
No db.commit() here.
"""

from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import Date, Numeric, and_, cast, func, select
from sqlalchemy.engine import Row
from sqlalchemy.orm import Session

from app.models import AuditLog, Category, Order, OrderItem, Product, User

CLIENT_ROLE = "client"

# Audit actions of the Extras module counted in the summary
DP_PACK_PURCHASED = "DP_PACK_PURCHASED"
AD_REWARD_GRANTED = "AD_REWARD_GRANTED"
THEME_PURCHASED = "THEME_PURCHASED"


def _line_revenue():
    return OrderItem.quantity * OrderItem.price_at_purchase


# Calendar day of the order in UTC (independent of the DB session time zone)
def _utc_day():
    return cast(func.timezone("UTC", Order.created_at), Date)


def _in(start: datetime, end: datetime):
    return and_(Order.created_at >= start, Order.created_at < end)


def _sum(expr, condition):
    return func.coalesce(func.sum(expr).filter(condition), 0)


# Order KPIs of the current and the previous period in one pass over the order
# lines of both periods. Profit and "known revenue" count only lines whose product
# has a cost_price.
def get_kpis(
    db: Session,
    current: tuple[datetime, datetime],
    previous: tuple[datetime, datetime],
) -> Row:
    known_cost = Product.cost_price.is_not(None)
    profit = OrderItem.quantity * (OrderItem.price_at_purchase - Product.cost_price)
    columns = []
    for prefix, (start, end) in (("cur", current), ("prev", previous)):
        period = _in(start, end)
        columns += [
            func.count(Order.id.distinct()).filter(period).label(f"{prefix}_orders"),
            func.count(Order.user_id.distinct()).filter(period).label(f"{prefix}_buyers"),
            _sum(OrderItem.quantity, period).label(f"{prefix}_units"),
            _sum(_line_revenue(), period).label(f"{prefix}_revenue"),
            _sum(profit, and_(period, known_cost)).label(f"{prefix}_profit"),
            _sum(_line_revenue(), and_(period, known_cost)).label(
                f"{prefix}_known_revenue"
            ),
        ]
    return db.execute(
        select(*columns)
        .select_from(OrderItem)
        .join(Order, Order.id == OrderItem.order_id)
        .join(Product, Product.id == OrderItem.product_id)
        .where(Order.created_at >= previous[0], Order.created_at < current[1])
    ).one()


# Clients registered in the current and in the previous period
def count_new_users(
    db: Session,
    current: tuple[datetime, datetime],
    previous: tuple[datetime, datetime],
) -> Row:
    def registered(start: datetime, end: datetime):
        return and_(User.created_at >= start, User.created_at < end)

    return db.execute(
        select(
            func.count(User.id).filter(registered(*current)).label("current"),
            func.count(User.id).filter(registered(*previous)).label("previous"),
        ).where(User.role == CLIENT_ROLE)
    ).one()


# Orders, units and revenue per UTC day; days without orders are absent
def get_daily(
    db: Session, start: datetime, end: datetime
) -> dict[date, tuple[int, int, Decimal]]:
    day = _utc_day()
    rows = db.execute(
        select(
            day.label("day"),
            func.count(Order.id.distinct()).label("orders"),
            func.sum(OrderItem.quantity).label("units"),
            func.sum(_line_revenue()).label("revenue"),
        )
        .select_from(OrderItem)
        .join(Order, Order.id == OrderItem.order_id)
        .where(_in(start, end))
        .group_by(day)
    ).all()
    return {row.day: (int(row.orders), int(row.units), row.revenue) for row in rows}


# Units and revenue per category in the period; every category is listed, also
# those without sales
def get_categories(db: Session, start: datetime, end: datetime) -> list[Row]:
    sales = (
        select(
            Product.category_id.label("category_id"),
            func.sum(OrderItem.quantity).label("units"),
            func.sum(_line_revenue()).label("revenue"),
        )
        .select_from(OrderItem)
        .join(Order, Order.id == OrderItem.order_id)
        .join(Product, Product.id == OrderItem.product_id)
        .where(_in(start, end))
        .group_by(Product.category_id)
        .subquery()
    )
    return list(
        db.execute(
            select(
                Category.id.label("category_id"),
                Category.name.label("name"),
                Category.name_i18n.label("name_i18n"),
                Category.slug.label("slug"),
                func.coalesce(sales.c.units, 0).label("units"),
                func.coalesce(sales.c.revenue, 0).label("revenue"),
            )
            .outerjoin(sales, sales.c.category_id == Category.id)
            .order_by(func.coalesce(sales.c.revenue, 0).desc(), Category.slug)
        ).all()
    )


# Units and revenue per seller (products.seller) in the period; NULL = no seller
def get_sellers(db: Session, start: datetime, end: datetime) -> list[Row]:
    revenue = func.sum(_line_revenue())
    return list(
        db.execute(
            select(
                Product.seller.label("seller"),
                func.sum(OrderItem.quantity).label("units"),
                revenue.label("revenue"),
            )
            .select_from(OrderItem)
            .join(Order, Order.id == OrderItem.order_id)
            .join(Product, Product.id == OrderItem.product_id)
            .where(_in(start, end))
            .group_by(Product.seller)
            .order_by(revenue.desc(), Product.seller.nulls_last())
        ).all()
    )


# Extras activity from the audit log: paid DP packs (their simulated EUR price),
# DP granted for ads and bought themes (simulated EUR; purchases from before the card
# payment were paid in DP and keep their DP price). Amounts are exact decimal text.
def get_extras(db: Session, start: datetime, end: datetime) -> Row:
    def amount(key: str):
        return cast(AuditLog.details[key].astext, Numeric(14, 2))

    is_pack = AuditLog.action == DP_PACK_PURCHASED
    is_ad = AuditLog.action == AD_REWARD_GRANTED
    is_theme = AuditLog.action == THEME_PURCHASED
    return db.execute(
        select(
            func.count(AuditLog.id).filter(is_pack).label("dp_packs"),
            func.coalesce(func.sum(amount("price_eur")).filter(is_pack), 0).label(
                "dp_packs_eur"
            ),
            func.coalesce(func.sum(amount("dp_amount")).filter(is_pack), 0).label(
                "dp_packs_dp"
            ),
            func.count(AuditLog.id).filter(is_ad).label("ad_rewards"),
            func.coalesce(func.sum(amount("dp_amount")).filter(is_ad), 0).label(
                "ad_rewards_dp"
            ),
            func.count(AuditLog.id).filter(is_theme).label("themes"),
            func.coalesce(func.sum(amount("price_eur")).filter(is_theme), 0).label(
                "themes_eur"
            ),
            func.coalesce(func.sum(amount("price_dp")).filter(is_theme), 0).label(
                "themes_dp"
            ),
        ).where(
            AuditLog.action.in_((DP_PACK_PURCHASED, AD_REWARD_GRANTED, THEME_PURCHASED)),
            AuditLog.created_at >= start,
            AuditLog.created_at < end,
        )
    ).one()


# One row per product that existed before the end of the period (active or not),
# with its sales in the current and the previous period and its last sale before
# the end of the period. The sales come from one aggregate subquery (no N+1).
def get_product_stats(
    db: Session,
    current: tuple[datetime, datetime],
    previous_start: datetime,
    category_id: int | None = None,
) -> list[Row]:
    start, end = current
    is_current = Order.created_at >= start
    is_previous = and_(Order.created_at >= previous_start, Order.created_at < start)
    sales = (
        select(
            OrderItem.product_id.label("product_id"),
            _sum(OrderItem.quantity, is_current).label("units"),
            _sum(_line_revenue(), is_current).label("revenue"),
            func.count(Order.id.distinct()).filter(is_current).label("orders"),
            _sum(OrderItem.quantity, is_previous).label("previous_units"),
            func.max(Order.created_at).label("last_sold_at"),
        )
        .select_from(OrderItem)
        .join(Order, Order.id == OrderItem.order_id)
        .where(Order.created_at < end)
        .group_by(OrderItem.product_id)
        .subquery()
    )
    query = (
        select(
            Product.id.label("product_id"),
            Product.title.label("title"),
            Product.title_i18n.label("title_i18n"),
            Product.seller.label("seller"),
            Product.price.label("price"),
            Product.cost_price.label("cost_price"),
            Product.is_active.label("is_active"),
            Product.created_at.label("created_at"),
            Category.id.label("category_id"),
            Category.name.label("category_name"),
            Category.name_i18n.label("category_i18n"),
            Category.slug.label("category_slug"),
            func.coalesce(sales.c.units, 0).label("units"),
            func.coalesce(sales.c.revenue, 0).label("revenue"),
            func.coalesce(sales.c.orders, 0).label("orders"),
            func.coalesce(sales.c.previous_units, 0).label("previous_units"),
            sales.c.last_sold_at.label("last_sold_at"),
        )
        .join(Category, Category.id == Product.category_id)
        .outerjoin(sales, sales.c.product_id == Product.id)
        .where(Product.created_at < end)
        .order_by(Product.id)
    )
    if category_id is not None:
        query = query.where(Product.category_id == category_id)
    return list(db.execute(query).all())


# Moment of the first order before `end`, or None for a store without orders
def first_order_at(db: Session, end: datetime) -> datetime | None:
    return db.scalar(select(func.min(Order.created_at)).where(Order.created_at < end))


# Products with the most units sold in the period, with their localizable titles
def get_top_products_by_units(
    db: Session, start: datetime, end: datetime, limit: int
) -> list[Row]:
    units = func.sum(OrderItem.quantity)
    return list(
        db.execute(
            select(
                Product.id.label("product_id"),
                Product.title.label("title"),
                Product.title_i18n.label("title_i18n"),
                units.label("units"),
            )
            .select_from(OrderItem)
            .join(Order, Order.id == OrderItem.order_id)
            .join(Product, Product.id == OrderItem.product_id)
            .where(_in(start, end))
            .group_by(Product.id)
            .order_by(units.desc(), Product.id)
            .limit(limit)
        ).all()
    )


def category_exists(db: Session, category_id: int) -> bool:
    return db.get(Category, category_id) is not None

