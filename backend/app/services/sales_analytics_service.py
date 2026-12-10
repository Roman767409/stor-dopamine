"""Admin sales analytics: period summary, product table, rule-based insights,
forecast and CSV export.

The SQL aggregates live in sales_analytics_repository; this module turns them into
API responses. Money is Decimal until the very end and leaves as a JSON number
rounded to cents, like everywhere else in the API. Percent values are rounded to
one decimal place. Nothing here returns emails or other personal data: buyers are
only counted.

Thresholds and rule settings: app/services/analytics_rules.py.
"""

import csv
import io
import math
from bisect import bisect_left, bisect_right
from dataclasses import dataclass
from datetime import date, datetime, time, timedelta, timezone
from decimal import Decimal
from typing import Any

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.core.lang import DEFAULT_LANG, localized
from app.models import User
from app.repositories import sales_analytics_repository as repo
from app.services import analytics_forecast, analytics_rules as rules
from app.services import audit_service, tracking_service

ZERO = Decimal("0")
HUNDRED = Decimal("100")
CENT = Decimal("0.01")
TENTH = Decimal("0.1")

ANALYTICS_EXPORTED = "ANALYTICS_EXPORTED"

PRODUCT_SORT_FIELDS = ("units", "revenue", "profit", "growth")
EXPORT_TYPES = ("products", "daily")


# --- Small helpers ---


def _money(value) -> float:
    return float(Decimal(value or 0).quantize(CENT))


def _pct_out(value: Decimal | None) -> float | None:
    return None if value is None else float(value.quantize(TENTH))


# part / whole in percent; None when the whole is zero
def _share(part, whole) -> Decimal | None:
    whole = Decimal(whole or 0)
    if whole == 0:
        return None
    return Decimal(part or 0) / whole * HUNDRED


# Change against the previous value in percent; None when there is nothing to
# compare with (previous value 0)
def _change(current, previous) -> Decimal | None:
    previous = Decimal(previous or 0)
    if previous == 0:
        return None
    return (Decimal(current or 0) - previous) / previous * HUNDRED


def _utc_midnight(day: date) -> datetime:
    return datetime.combine(day, time.min, tzinfo=timezone.utc)


def _as_utc(value: datetime) -> datetime:
    return value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value


def _error(status_code: int, code: str, message: str, details=None) -> HTTPException:
    detail = {"code": code, "message": message}
    if details is not None:
        detail["details"] = details
    return HTTPException(status_code=status_code, detail=detail)


# --- Period ---


@dataclass(frozen=True)
class Period:
    """UTC calendar days first..last, both included."""

    first: date
    last: date

    @property
    def days(self) -> int:
        return (self.last - self.first).days + 1

    @property
    def start(self) -> datetime:
        return _utc_midnight(self.first)

    # Exclusive end: midnight after the last day
    @property
    def end(self) -> datetime:
        return _utc_midnight(self.last + timedelta(days=1))

    @property
    def bounds(self) -> tuple[datetime, datetime]:
        return self.start, self.end

    # The period of the same length right before this one
    def previous(self) -> "Period":
        return Period(
            self.first - timedelta(days=self.days), self.first - timedelta(days=1)
        )

    def dates(self) -> list[date]:
        return [self.first + timedelta(days=i) for i in range(self.days)]

    def to_dict(self) -> dict:
        return {"from": self.first.isoformat(), "to": self.last.isoformat(), "days": self.days}


# Period from the query parameters. Defaults: `to` = today (UTC), `from` = the
# DEFAULT_PERIOD_DAYS days ending at `to`. Errors use the INVALID_DATE_RANGE code
# of the audit log filters.
def resolve_period(date_from: date | None, date_to: date | None) -> Period:
    last = date_to or tracking_service.utc_now().date()
    first = date_from or last - timedelta(days=rules.DEFAULT_PERIOD_DAYS - 1)
    if first > last:
        raise _error(422, "INVALID_DATE_RANGE", "'from' must not be later than 'to'")
    period = Period(first, last)
    if period.days > rules.MAX_PERIOD_DAYS:
        raise _error(
            422,
            "DATE_RANGE_TOO_LONG",
            f"The period must be at most {rules.MAX_PERIOD_DAYS} days",
            details={"max_days": rules.MAX_PERIOD_DAYS, "days": period.days},
        )
    return period


def check_horizon(horizon: int) -> None:
    if horizon not in rules.FORECAST_HORIZONS:
        raise _error(
            422,
            "INVALID_HORIZON",
            f"horizon must be one of {', '.join(map(str, rules.FORECAST_HORIZONS))}",
            details={"allowed": list(rules.FORECAST_HORIZONS)},
        )


def _ensure_category(db: Session, category_id: int | None) -> None:
    if category_id is not None and not repo.category_exists(db, category_id):
        raise _error(400, "CATEGORY_NOT_FOUND", "Category not found")


# The moment "days since ..." are counted to: now, or the end of a past period
def _as_of(period: Period) -> datetime:
    return min(tracking_service.utc_now(), period.end)


# --- Summary ---


def _kpi_values(row, prefix: str, new_users: int) -> dict[str, Any]:
    orders = int(getattr(row, f"{prefix}_orders"))
    revenue = Decimal(getattr(row, f"{prefix}_revenue"))
    known_revenue = Decimal(getattr(row, f"{prefix}_known_revenue"))
    return {
        "orders": orders,
        "revenue": revenue,
        "units": int(getattr(row, f"{prefix}_units")),
        "average_order_value": revenue / orders if orders else ZERO,
        "unique_buyers": int(getattr(row, f"{prefix}_buyers")),
        "new_users": int(new_users),
        # Profit of the lines whose product has a cost_price ...
        "profit": Decimal(getattr(row, f"{prefix}_profit")),
        # ... and the share of the revenue those lines make up
        "profit_coverage_pct": _share(known_revenue, revenue),
    }


MONEY_KPIS = ("revenue", "average_order_value", "profit")
COUNT_KPIS = ("orders", "units", "unique_buyers", "new_users")


def _kpi_out(values: dict[str, Any]) -> dict[str, Any]:
    out: dict[str, Any] = {key: _money(values[key]) for key in MONEY_KPIS}
    out.update({key: values[key] for key in COUNT_KPIS})
    out["profit_coverage_pct"] = _pct_out(values["profit_coverage_pct"])
    return out


def _daily_series(
    period: Period, daily: dict[date, tuple[int, int, Decimal]]
) -> list[dict]:
    series = []
    for day in period.dates():
        orders, units, revenue = daily.get(day, (0, 0, ZERO))
        series.append(
            {"date": day.isoformat(), "orders": orders, "units": units, "revenue": _money(revenue)}
        )
    return series


def _category_breakdown(rows, lang: str) -> list[dict]:
    total = sum((Decimal(row.revenue) for row in rows), ZERO)
    return [
        {
            "category_id": row.category_id,
            "name": localized(row.name_i18n, row.name, lang),
            "slug": row.slug,
            "units": int(row.units),
            "revenue": _money(row.revenue),
            "share_pct": _pct_out(_share(row.revenue, total)),
        }
        for row in rows
    ]


def get_summary(db: Session, period: Period, lang: str = DEFAULT_LANG) -> dict:
    previous = period.previous()
    kpis = repo.get_kpis(db, period.bounds, previous.bounds)
    users = repo.count_new_users(db, period.bounds, previous.bounds)
    current = _kpi_values(kpis, "cur", users.current)
    before = _kpi_values(kpis, "prev", users.previous)

    categories = _category_breakdown(repo.get_categories(db, *period.bounds), lang)
    sellers = repo.get_sellers(db, *period.bounds)
    extras = repo.get_extras(db, *period.bounds)

    return {
        "period": period.to_dict(),
        "previous_period": previous.to_dict(),
        "kpis": {
            "current": _kpi_out(current),
            "previous": _kpi_out(before),
            "change_pct": {
                key: _pct_out(_change(current[key], before[key]))
                for key in (*COUNT_KPIS, *MONEY_KPIS)
            },
        },
        "daily": _daily_series(period, repo.get_daily(db, *period.bounds)),
        "categories": categories,
        "sellers": [
            {
                # null: products without a seller
                "seller": row.seller,
                "units": int(row.units),
                "revenue": _money(row.revenue),
                "share_pct": _pct_out(_share(row.revenue, current["revenue"])),
            }
            for row in sellers
        ],
        # Simulated monetization (Extras), from the audit log
        "extras": {
            "dp_packs_purchased": int(extras.dp_packs),
            "dp_packs_revenue_eur": _money(extras.dp_packs_eur),
            "dp_packs_dp": _money(extras.dp_packs_dp),
            "ad_rewards_granted": int(extras.ad_rewards),
            "ad_rewards_dp": _money(extras.ad_rewards_dp),
            "themes_purchased": int(extras.themes),
            "themes_revenue_eur": _money(extras.themes_eur),
            "themes_dp_spent": _money(extras.themes_dp),
        },
    }


# --- Products ---


# Per-product numbers as Decimal/int, for every product that existed before the
# end of the period (active or not). Shares and ABC classes are computed over all
# of them, so hiding inactive products does not change the classes of the others.
def _product_stats(
    db: Session, period: Period, category_id: int | None, lang: str
) -> tuple[list[dict], Decimal]:
    rows = repo.get_product_stats(db, period.bounds, period.previous().start, category_id)
    total_revenue = sum((Decimal(row.revenue) for row in rows), ZERO)
    as_of = _as_of(period)

    stats = []
    for row in rows:
        units = int(row.units)
        revenue = Decimal(row.revenue)
        cost = row.cost_price
        profit = margin = None
        if cost is not None:
            profit = revenue - units * cost
            # Margin of the real sales; without sales, the margin of the list price
            if revenue > 0:
                margin = profit / revenue * HUNDRED
            else:
                margin = (row.price - cost) / row.price * HUNDRED
        last_sold_at = _as_utc(row.last_sold_at) if row.last_sold_at else None
        stats.append(
            {
                "product_id": row.product_id,
                "title": localized(row.title_i18n, row.title, lang),
                "category": {
                    "id": row.category_id,
                    "name": localized(row.category_i18n, row.category_name, lang),
                    "slug": row.category_slug,
                },
                "seller": row.seller,
                "price": row.price,
                "cost_price": cost,
                "is_active": row.is_active,
                "units": units,
                "previous_units": int(row.previous_units),
                "units_growth_pct": _change(units, row.previous_units),
                "revenue": revenue,
                "orders": int(row.orders),
                "revenue_share_pct": _share(revenue, total_revenue),
                "profit": profit,
                "margin_pct": margin,
                "last_sold_at": last_sold_at,
                "days_since_last_sale": (
                    max((as_of - last_sold_at).days, 0) if last_sold_at else None
                ),
                "days_since_created": max((as_of - _as_utc(row.created_at)).days, 0),
                "abc_class": "C",
            }
        )

    # ABC: largest revenue first; the share accumulated before a product decides
    cumulative = ZERO
    for item in sorted(stats, key=lambda s: (-s["revenue"], str(s["product_id"]))):
        if item["revenue"] <= 0:
            break
        if cumulative < rules.ABC_A_MAX_CUMULATIVE_PCT:
            item["abc_class"] = "A"
        elif cumulative < rules.ABC_B_MAX_CUMULATIVE_PCT:
            item["abc_class"] = "B"
        cumulative += item["revenue_share_pct"]
    return stats, total_revenue


def _product_out(item: dict) -> dict:
    return {
        "product_id": str(item["product_id"]),
        "title": item["title"],
        "category": item["category"],
        "seller": item["seller"],
        "price": _money(item["price"]),
        "cost_price": None if item["cost_price"] is None else _money(item["cost_price"]),
        "is_active": item["is_active"],
        "units": item["units"],
        "previous_units": item["previous_units"],
        "units_growth_pct": _pct_out(item["units_growth_pct"]),
        "revenue": _money(item["revenue"]),
        "orders": item["orders"],
        "revenue_share_pct": _pct_out(item["revenue_share_pct"]),
        "profit": None if item["profit"] is None else _money(item["profit"]),
        "margin_pct": _pct_out(item["margin_pct"]),
        "last_sold_at": item["last_sold_at"].isoformat() if item["last_sold_at"] else None,
        "days_since_last_sale": item["days_since_last_sale"],
        "days_since_created": item["days_since_created"],
        "abc_class": item["abc_class"],
    }


SORT_KEYS = {
    "units": "units",
    "revenue": "revenue",
    "profit": "profit",
    "growth": "units_growth_pct",
}


# Sorted by the chosen field; products without a value (no cost, nothing to
# compare with) always go last. Ties are broken by the title.
def _sorted_products(stats: list[dict], sort: str, order: str) -> list[dict]:
    key = SORT_KEYS[sort]
    by_title = sorted(stats, key=lambda s: (s["title"].casefold(), str(s["product_id"])))
    with_value = [s for s in by_title if s[key] is not None]
    without = [s for s in by_title if s[key] is None]
    # sort() is stable also with reverse=True, so equal values keep the title order
    with_value.sort(key=lambda s: s[key], reverse=order == "desc")
    return with_value + without


def _select_products(
    db: Session,
    period: Period,
    *,
    category_id: int | None,
    include_inactive: bool,
    sort: str,
    order: str,
    lang: str,
) -> tuple[list[dict], Decimal]:
    _ensure_category(db, category_id)
    stats, total_revenue = _product_stats(db, period, category_id, lang)
    if not include_inactive:
        stats = [s for s in stats if s["is_active"]]
    return _sorted_products(stats, sort, order), total_revenue


def get_products(
    db: Session,
    period: Period,
    *,
    sort: str = "revenue",
    order: str = "desc",
    limit: int = 50,
    category_id: int | None = None,
    include_inactive: bool = False,
    lang: str = DEFAULT_LANG,
) -> dict:
    items, total_revenue = _select_products(
        db,
        period,
        category_id=category_id,
        include_inactive=include_inactive,
        sort=sort,
        order=order,
        lang=lang,
    )
    return {
        "period": period.to_dict(),
        "previous_period": period.previous().to_dict(),
        "total_revenue": _money(total_revenue),
        "total": len(items),
        "items": [_product_out(item) for item in items[:limit]],
    }


# --- Insights ---


def _num(value) -> Any:
    if isinstance(value, Decimal):
        return float(value)
    return value


def _insight(
    code: str,
    *,
    product_id=None,
    title: str | None = None,
    metrics: dict,
    params: dict,
    impact: Decimal = ZERO,
) -> dict:
    return {
        "code": code,
        "severity": rules.INSIGHT_RULES[code].severity,
        "product_id": str(product_id) if product_id is not None else None,
        "title": title,
        "metrics": metrics,
        "params": {key: _num(value) for key, value in params.items()},
        "_impact": impact,
    }


class _UnitRanks:
    """Position of a unit count among the active products (ties share a rank)."""

    def __init__(self, units: list[int]):
        self.sorted = sorted(units)
        self.n = len(units)

    # Percent of the products that sold more units
    def pct_more(self, units: int) -> Decimal:
        return Decimal(self.n - bisect_right(self.sorted, units)) / self.n * HUNDRED

    # Percent of the products that sold fewer units
    def pct_fewer(self, units: int) -> Decimal:
        return Decimal(bisect_left(self.sorted, units)) / self.n * HUNDRED

    def in_top(self, units: int, top_pct: Decimal) -> bool:
        return units > 0 and self.pct_more(units) < top_pct

    def in_bottom(self, units: int, bottom_pct: Decimal) -> bool:
        return self.pct_fewer(units) < bottom_pct


def _product_metrics(item: dict) -> dict:
    return {
        "units": item["units"],
        "previous_units": item["previous_units"],
        "units_growth_pct": _pct_out(item["units_growth_pct"]),
        "revenue": _money(item["revenue"]),
        "revenue_share_pct": _pct_out(item["revenue_share_pct"]),
        "margin_pct": _pct_out(item["margin_pct"]),
        "profit": None if item["profit"] is None else _money(item["profit"]),
        "price": _money(item["price"]),
        "abc_class": item["abc_class"],
    }


def _product_insights(active: list[dict]) -> list[dict]:
    if not active:
        return []
    ranks = _UnitRanks([item["units"] for item in active])
    found = []
    for item in active:
        units, previous = item["units"], item["previous_units"]
        growth, margin = item["units_growth_pct"], item["margin_pct"]
        common = {"product_id": item["product_id"], "title": item["title"]}

        def add(code: str, params: dict, impact: Decimal, **extra_metrics) -> None:
            metrics = {**_product_metrics(item), **extra_metrics}
            found.append(_insight(code, metrics=metrics, params=params, impact=impact, **common))

        top_rank = {"units_rank_pct": _pct_out(ranks.pct_more(units))}

        if (
            ranks.in_top(units, rules.RESTOCK_TOP_PCT)
            and growth is not None
            and growth >= rules.RESTOCK_MIN_GROWTH_PCT
        ):
            add(
                "RESTOCK_BESTSELLER",
                {"top_pct": rules.RESTOCK_TOP_PCT, "min_growth_pct": rules.RESTOCK_MIN_GROWTH_PCT},
                item["revenue"],
                **top_rank,
            )

        if (
            previous >= rules.DECLINING_MIN_PREVIOUS_UNITS
            and growth is not None
            and growth <= -rules.DECLINING_MIN_DROP_PCT
        ):
            add(
                "DECLINING",
                {
                    "min_drop_pct": rules.DECLINING_MIN_DROP_PCT,
                    "min_previous_units": rules.DECLINING_MIN_PREVIOUS_UNITS,
                },
                # Revenue at stake: the lost units at the current price
                (previous - units) * item["price"],
            )

        last_sale_days = item["days_since_last_sale"]
        if (
            item["days_since_created"] >= rules.NO_SALES_MIN_AGE_DAYS
            and (last_sale_days is None or last_sale_days >= rules.NO_SALES_DAYS)
        ):
            add(
                "NO_SALES",
                {"no_sales_days": rules.NO_SALES_DAYS, "min_age_days": rules.NO_SALES_MIN_AGE_DAYS},
                item["price"],
                days_since_last_sale=last_sale_days,
                days_since_created=item["days_since_created"],
                never_sold=item["last_sold_at"] is None,
            )

        if (
            margin is not None
            and margin < rules.LOW_MARGIN_MAX_PCT
            and ranks.in_top(units, rules.LOW_MARGIN_TOP_PCT)
        ):
            add(
                "LOW_MARGIN_HIGH_VOLUME",
                {"max_margin_pct": rules.LOW_MARGIN_MAX_PCT, "top_pct": rules.LOW_MARGIN_TOP_PCT},
                item["revenue"],
                **top_rank,
            )

        if (
            margin is not None
            and margin >= rules.HIGH_MARGIN_MIN_PCT
            and ranks.in_bottom(units, rules.HIGH_MARGIN_BOTTOM_PCT)
        ):
            add(
                "HIGH_MARGIN_LOW_VOLUME",
                {
                    "min_margin_pct": rules.HIGH_MARGIN_MIN_PCT,
                    "bottom_pct": rules.HIGH_MARGIN_BOTTOM_PCT,
                },
                # Profit per unit that more sales would bring
                item["price"] * margin / HUNDRED,
                units_bottom_rank_pct=_pct_out(ranks.pct_fewer(units)),
            )
    return found


def _missing_cost_insight(active: list[dict], total_revenue: Decimal) -> dict | None:
    missing = sorted(
        (item for item in active if item["cost_price"] is None),
        key=lambda item: -item["revenue"],
    )
    if not missing:
        return None
    revenue = sum((item["revenue"] for item in missing), ZERO)
    return _insight(
        "MISSING_COST",
        metrics={
            "products_count": len(missing),
            "revenue": _money(revenue),
            "revenue_share_pct": _pct_out(_share(revenue, total_revenue)),
        },
        params={
            # The products with the most revenue first
            "product_ids": [str(item["product_id"]) for item in missing[: rules.MISSING_COST_MAX_IDS]],
        },
        impact=revenue,
    )


def _category_insights(rows, lang: str) -> list[dict]:
    total = sum((Decimal(row.revenue) for row in rows), ZERO)
    found = []
    for row in rows:
        share = _share(row.revenue, total)
        if share is not None and share > rules.CATEGORY_DOMINANCE_MIN_SHARE_PCT:
            found.append(
                _insight(
                    "CATEGORY_DOMINANCE",
                    title=localized(row.name_i18n, row.name, lang),
                    metrics={
                        "revenue": _money(row.revenue),
                        "units": int(row.units),
                        "share_pct": _pct_out(share),
                    },
                    params={
                        "category_id": row.category_id,
                        "category_slug": row.slug,
                        "min_share_pct": rules.CATEGORY_DOMINANCE_MIN_SHARE_PCT,
                    },
                    impact=Decimal(row.revenue),
                )
            )
    return found


def _insight_sort_key(insight: dict):
    rule = rules.INSIGHT_RULES[insight["code"]]
    return (
        rules.SEVERITY_ORDER[rule.severity],
        rule.priority,
        -insight["_impact"],
        insight["title"] or "",
    )


def get_insights(db: Session, period: Period, lang: str = DEFAULT_LANG) -> dict:
    previous = period.previous()
    orders = int(repo.get_kpis(db, period.bounds, previous.bounds).cur_orders)
    result = {
        "period": period.to_dict(),
        "previous_period": previous.to_dict(),
        "orders": orders,
    }
    if orders < rules.MIN_ORDERS_FOR_INSIGHTS:
        insight = _insight(
            "INSUFFICIENT_DATA",
            metrics={"orders": orders},
            params={"min_orders": rules.MIN_ORDERS_FOR_INSIGHTS},
        )
        insight.pop("_impact")
        return {**result, "status": "INSUFFICIENT_DATA", "total": 1, "insights": [insight]}

    stats, total_revenue = _product_stats(db, period, None, lang)
    active = [item for item in stats if item["is_active"]]
    insights = _product_insights(active)
    insights += _category_insights(repo.get_categories(db, *period.bounds), lang)
    missing = _missing_cost_insight(active, total_revenue)
    if missing is not None:
        insights.append(missing)

    insights.sort(key=_insight_sort_key)
    for insight in insights:
        insight.pop("_impact")
    return {
        **result,
        "status": "OK",
        "total": len(insights),
        "insights": insights[: rules.MAX_INSIGHTS],
    }


# --- Forecast ---


def _model_out(model: analytics_forecast.ForecastModel, money: bool) -> dict:
    round_to = 2 if money else 3
    return {
        "trend_per_day": round(model.slope, round_to),
        "weekday_coefficients": [round(c, 3) for c in model.weekday_coefficients],
        "residual_std": round(model.residual_std, round_to),
    }


# Expected demand of one top product over the next FORECAST_DEMAND_DAYS days
def _demand_out(row, total_units: float, demand_units: float, lang: str) -> dict:
    expected = demand_units * int(row.units) / total_units if total_units else 0.0
    return {
        "product_id": str(row.product_id),
        "title": localized(row.title_i18n, row.title, lang),
        "units_history": int(row.units),
        "share_pct": _pct_out(_share(row.units, total_units)),
        "expected_units": round(expected, 1),
        # Whole units to plan for: rounded up (a tiny epsilon absorbs float noise)
        "suggested_stock": math.ceil(expected - 1e-9),
    }


# Forecast of daily revenue and units. History: the FORECAST_WINDOW_DAYS days
# ending at `last_day` (default: yesterday, the last complete UTC day), cut to the
# day of the first order if the store is younger.
def get_forecast(
    db: Session,
    horizon: int,
    last_day: date | None = None,
    lang: str = DEFAULT_LANG,
) -> dict:
    last_day = last_day or tracking_service.utc_now().date() - timedelta(days=1)
    window = Period(last_day - timedelta(days=rules.FORECAST_WINDOW_DAYS - 1), last_day)
    first_order = repo.first_order_at(db, window.end)
    history_days = (
        (last_day - _as_utc(first_order).astimezone(timezone.utc).date()).days + 1
        if first_order is not None
        else 0
    )
    result = {
        "method": rules.FORECAST_METHOD,
        "horizon": horizon,
        "history_days": history_days,
        "params": {
            "window_days": rules.FORECAST_WINDOW_DAYS,
            "min_history_days": rules.FORECAST_MIN_HISTORY_DAYS,
            "band_sigma": rules.FORECAST_BAND_SIGMA,
            "demand_days": rules.FORECAST_DEMAND_DAYS,
        },
    }
    if history_days < rules.FORECAST_MIN_HISTORY_DAYS:
        return {
            **result,
            "status": "INSUFFICIENT_DATA",
            "history": [],
            "forecast": [],
            "totals": None,
            "models": None,
            "top_products": [],
        }

    if history_days < window.days:
        window = Period(last_day - timedelta(days=history_days - 1), last_day)
    daily = repo.get_daily(db, *window.bounds)
    days = window.dates()
    revenue = [float(daily.get(day, (0, 0, ZERO))[2]) for day in days]
    units = [float(daily.get(day, (0, 0, ZERO))[1]) for day in days]
    weekdays = [day.weekday() for day in days]

    revenue_model = analytics_forecast.fit(revenue, weekdays)
    units_model = analytics_forecast.fit(units, weekdays)

    steps = max(horizon, rules.FORECAST_DEMAND_DAYS)
    future = [last_day + timedelta(days=i + 1) for i in range(steps)]
    future_weekdays = [day.weekday() for day in future]
    sigma = rules.FORECAST_BAND_SIGMA
    revenue_forecast = analytics_forecast.predict(revenue_model, future_weekdays, sigma)
    units_forecast = analytics_forecast.predict(units_model, future_weekdays, sigma)

    # Purchase planning: each top product keeps its share of the units sold in the
    # history window, applied to the forecast units of the next DEMAND_DAYS days
    total_units = sum(units)
    demand_units = sum(value for value, _, _ in units_forecast[: rules.FORECAST_DEMAND_DAYS])
    top_rows = repo.get_top_products_by_units(
        db, *window.bounds, rules.FORECAST_TOP_PRODUCTS
    )

    return {
        **result,
        "status": "OK",
        "history": [
            {"date": day.isoformat(), "revenue": _money(r), "units": int(u)}
            for day, r, u in zip(days, revenue, units)
        ],
        "forecast": [
            {
                "date": day.isoformat(),
                "revenue": _money(r[0]),
                "revenue_low": _money(r[1]),
                "revenue_high": _money(r[2]),
                "units": round(u[0], 1),
                "units_low": round(u[1], 1),
                "units_high": round(u[2], 1),
            }
            for day, r, u in list(zip(future, revenue_forecast, units_forecast))[:horizon]
        ],
        "totals": {
            "revenue": _money(sum(r[0] for r in revenue_forecast[:horizon])),
            "units": round(sum(u[0] for u in units_forecast[:horizon]), 1),
        },
        "models": {
            "revenue": _model_out(revenue_model, money=True),
            "units": _model_out(units_model, money=False),
        },
        "top_products": [
            _demand_out(row, total_units, demand_units, lang) for row in top_rows
        ],
    }


# --- CSV export ---

# Characters that make Excel/LibreOffice treat a cell as a formula (OWASP CSV injection)
FORMULA_PREFIXES = ("=", "+", "-", "@", "\t", "\r")


# Text cells starting with a formula character get a leading apostrophe, so the
# spreadsheet shows them as text. Numbers are formatted by the server and cannot
# hold a formula, so a negative number stays a number.
def csv_safe(value: Any) -> Any:
    if isinstance(value, str) and value.startswith(FORMULA_PREFIXES):
        return "'" + value
    return value


def _cell(value: Any) -> Any:
    if value is None:
        return ""
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, (int, float, Decimal)):
        return value
    return csv_safe(str(value))


PRODUCT_COLUMNS = (
    "product_id",
    "title",
    "category",
    "seller",
    "is_active",
    "price",
    "cost_price",
    "units",
    "previous_units",
    "units_growth_pct",
    "revenue",
    "revenue_share_pct",
    "orders",
    "profit",
    "margin_pct",
    "abc_class",
    "last_sold_at",
    "days_since_created",
)
DAILY_COLUMNS = ("date", "orders", "units", "revenue")


def _product_csv_rows(items: list[dict]) -> list[list]:
    rows = []
    for item in items:
        out = _product_out(item)
        out["category"] = item["category"]["name"]
        rows.append([out[column] for column in PRODUCT_COLUMNS])
    return rows


# UTF-8 with a BOM, so Excel detects the encoding (Cyrillic and Polish titles)
def _to_csv(header: tuple[str, ...], rows: list[list]) -> bytes:
    buffer = io.StringIO()
    writer = csv.writer(buffer, lineterminator="\r\n")
    writer.writerow(header)
    for row in rows:
        writer.writerow([_cell(value) for value in row])
    return ("﻿" + buffer.getvalue()).encode("utf-8")


# Builds the CSV and records ANALYTICS_EXPORTED in the audit log.
# Returns (file name, CSV bytes).
def export_csv(
    db: Session,
    period: Period,
    *,
    export_type: str,
    actor: User,
    request_id: str | None,
    sort: str = "revenue",
    order: str = "desc",
    category_id: int | None = None,
    include_inactive: bool = False,
    lang: str = DEFAULT_LANG,
) -> tuple[str, bytes]:
    if export_type == "products":
        items, _ = _select_products(
            db,
            period,
            category_id=category_id,
            include_inactive=include_inactive,
            sort=sort,
            order=order,
            lang=lang,
        )
        header, rows = PRODUCT_COLUMNS, _product_csv_rows(items)
    else:
        series = _daily_series(period, repo.get_daily(db, *period.bounds))
        header = DAILY_COLUMNS
        rows = [[day[column] for column in DAILY_COLUMNS] for day in series]

    content = _to_csv(header, rows)
    details = {
        "type": export_type,
        "from": period.first.isoformat(),
        "to": period.last.isoformat(),
        "rows": len(rows),
    }
    if export_type == "products":
        details.update(
            {
                "category_id": category_id,
                "include_inactive": include_inactive,
                "sort": sort,
                "order": order,
            }
        )
    try:
        audit_service.record(
            db,
            actor=actor,
            action=ANALYTICS_EXPORTED,
            entity_type="analytics",
            entity_id=export_type,
            details=details,
            request_id=request_id,
        )
        db.commit()
    except Exception:
        db.rollback()
        raise
    filename = f"analytics-{export_type}-{period.first.isoformat()}_{period.last.isoformat()}.csv"
    return filename, content

