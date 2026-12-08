"""Thresholds of the admin sales analytics: periods, ABC classes, insights, forecast.

Every number the analytics uses to classify products or to give advice lives here,
so tuning the advice never means touching the SQL or the service code.

Percentages are written as percent values (20 means 20 %), like in the API
responses. The backend only returns insight codes and numbers; the frontend
turns a code into a sentence in the user's language.
"""

from dataclasses import dataclass
from decimal import Decimal

# --- Periods ---

# Default period when the request has no `from`/`to`: the last 30 UTC days, today included
DEFAULT_PERIOD_DAYS = 30
# Longest allowed period; the previous period for comparison has the same length
MAX_PERIOD_DAYS = 365

# --- ABC analysis (Pareto) ---
# Products are sorted by revenue, largest first, and their revenue shares are added
# up. A product is in class A while the share accumulated BEFORE it is under 80 %
# (so the product that crosses 80 % is still A), B while it is under 95 %, C after
# that. Products without revenue are always C.
ABC_A_MAX_CUMULATIVE_PCT = Decimal("80")
ABC_B_MAX_CUMULATIVE_PCT = Decimal("95")

# --- Insights ---

# Fewer orders than this in the period: no advice at all, only INSUFFICIENT_DATA.
# Percent changes on a handful of orders are noise.
MIN_ORDERS_FOR_INSIGHTS = 10
# Longest insights list returned
MAX_INSIGHTS = 20

# Ranking by units sold among the active products. "Top X %": fewer than X % of
# the products sold more units (ties share a rank). "Bottom X %": fewer than X % of
# the products sold fewer units. A product with 0 units is never in a top group.

# RESTOCK_BESTSELLER: a best seller that is still growing -> order more stock
RESTOCK_TOP_PCT = Decimal("20")
RESTOCK_MIN_GROWTH_PCT = Decimal("20")

# DECLINING: units fell by at least this much against the previous period...
DECLINING_MIN_DROP_PCT = Decimal("30")
# ...and the previous period had enough units for the drop to mean something
DECLINING_MIN_PREVIOUS_UNITS = 5

# NO_SALES: an active product without a single sale for this many days (up to the
# end of the period) that has been in the catalog at least as long ->
# a candidate for a discount or for removal
NO_SALES_DAYS = 30
NO_SALES_MIN_AGE_DAYS = 30

# LOW_MARGIN_HIGH_VOLUME: sells a lot but earns little -> check the price or the supplier
LOW_MARGIN_MAX_PCT = Decimal("10")
LOW_MARGIN_TOP_PCT = Decimal("30")

# HIGH_MARGIN_LOW_VOLUME: earns well per unit but sells little -> promote it
HIGH_MARGIN_MIN_PCT = Decimal("40")
HIGH_MARGIN_BOTTOM_PCT = Decimal("30")

# CATEGORY_DOMINANCE: one category brings more than this share of the revenue ->
# the store depends on it; consider widening the other categories
CATEGORY_DOMINANCE_MIN_SHARE_PCT = Decimal("60")

# MISSING_COST: active products without cost_price -> profit and margin are
# incomplete. One insight for all of them; product ids go to params.
MISSING_COST_MAX_IDS = 50


@dataclass(frozen=True)
class InsightRule:
    severity: str  # success | info | warning
    # Lower comes first among insights of the same severity
    priority: int


# Insight codes with their severity and order. The list is sorted by severity
# (warning, success, info), then by priority, then by the money at stake.
INSIGHT_RULES: dict[str, InsightRule] = {
    "DECLINING": InsightRule("warning", 10),
    "LOW_MARGIN_HIGH_VOLUME": InsightRule("warning", 20),
    "NO_SALES": InsightRule("warning", 30),
    "CATEGORY_DOMINANCE": InsightRule("warning", 40),
    "RESTOCK_BESTSELLER": InsightRule("success", 10),
    "HIGH_MARGIN_LOW_VOLUME": InsightRule("info", 10),
    "MISSING_COST": InsightRule("info", 20),
    "INSUFFICIENT_DATA": InsightRule("info", 0),
}

SEVERITY_ORDER = {"warning": 0, "success": 1, "info": 2}

# --- Forecast ---

# Method code returned with every forecast; the frontend explains it in plain words
FORECAST_METHOD = "LINEAR_TREND_WEEKDAY_SEASONALITY"
# Days of history the trend and the weekday coefficients are fitted on
FORECAST_WINDOW_DAYS = 28
# Less history than this (counted from the first order ever): INSUFFICIENT_DATA
FORECAST_MIN_HISTORY_DAYS = 14
# Allowed forecast horizons, in days
FORECAST_HORIZONS = (7, 14, 30)
# Width of the "likely range" around the forecast, in standard deviations of the
# differences between the fitted model and the real history
FORECAST_BAND_SIGMA = 1.5
# Products in the purchase-planning block and the days they are planned for
FORECAST_TOP_PRODUCTS = 5
FORECAST_DEMAND_DAYS = 30
