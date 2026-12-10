"""Responses of the admin sales analytics (/api/admin/analytics/*).

Money is a JSON number in DP rounded to cents; *_pct fields are percent values
(12.5 means 12.5 %) rounded to one decimal place, or null when there is nothing
to compute them from (e.g. growth against a previous period without sales).
No emails or other personal data: buyers are only counted.
"""

from typing import Any, Literal

from pydantic import BaseModel, Field

Severity = Literal["success", "info", "warning"]
AbcClass = Literal["A", "B", "C"]
Status = Literal["OK", "INSUFFICIENT_DATA"]


# UTC calendar days, both included
class PeriodOut(BaseModel):
    from_: str = Field(alias="from")
    to: str
    days: int

    model_config = {"populate_by_name": True}


class KpiOut(BaseModel):
    orders: int
    revenue: float
    units: int
    average_order_value: float
    unique_buyers: int
    # Clients registered in the period
    new_users: int
    # Profit of the order lines whose product has a cost_price ...
    profit: float
    # ... and the share of the revenue those lines make up (null without revenue)
    profit_coverage_pct: float | None


class KpiChangeOut(BaseModel):
    orders: float | None
    units: float | None
    unique_buyers: float | None
    new_users: float | None
    revenue: float | None
    average_order_value: float | None
    profit: float | None


class KpiBlockOut(BaseModel):
    current: KpiOut
    previous: KpiOut
    # Change of the current value against the previous one, in percent
    change_pct: KpiChangeOut


class DailySalesOut(BaseModel):
    date: str
    orders: int
    units: int
    revenue: float


class CategorySalesOut(BaseModel):
    category_id: int
    name: str
    slug: str
    units: int
    revenue: float
    share_pct: float | None


class SellerSalesOut(BaseModel):
    # null: products without a seller
    seller: str | None
    units: int
    revenue: float
    share_pct: float | None


# Simulated monetization (Extras) counted from the audit log
class ExtrasOut(BaseModel):
    dp_packs_purchased: int
    dp_packs_revenue_eur: float
    dp_packs_dp: float
    ad_rewards_granted: int
    ad_rewards_dp: float
    themes_purchased: int
    # Simulated EUR of the themes bought with the test card
    themes_revenue_eur: float
    # DP of the themes bought before the card payment (older audit entries)
    themes_dp_spent: float


class SummaryResponse(BaseModel):
    period: PeriodOut
    previous_period: PeriodOut
    kpis: KpiBlockOut
    # Every day of the period, oldest first; days without orders have zeros
    daily: list[DailySalesOut]
    categories: list[CategorySalesOut]
    sellers: list[SellerSalesOut]
    extras: ExtrasOut


class ProductCategoryOut(BaseModel):
    id: int
    name: str
    slug: str


class ProductStatsOut(BaseModel):
    product_id: str
    title: str
    category: ProductCategoryOut
    seller: str | None
    price: float
    cost_price: float | None
    is_active: bool
    units: int
    previous_units: int
    # null when the previous period had no sales
    units_growth_pct: float | None
    revenue: float
    orders: int
    revenue_share_pct: float | None
    # null without cost_price
    profit: float | None
    # Of the real sales; for a product without sales, of the list price
    margin_pct: float | None
    last_sold_at: str | None
    days_since_last_sale: int | None
    days_since_created: int
    abc_class: AbcClass


class ProductsResponse(BaseModel):
    period: PeriodOut
    previous_period: PeriodOut
    # Revenue of all products in the filter (inactive ones included)
    total_revenue: float
    # Products matching the filters before `limit`
    total: int
    items: list[ProductStatsOut]


class InsightOut(BaseModel):
    code: str
    severity: Severity
    product_id: str | None
    # Localized product title (category name for CATEGORY_DOMINANCE), or null
    title: str | None
    # The numbers behind the advice
    metrics: dict[str, Any]
    # The thresholds of the rule and ids the advice refers to
    params: dict[str, Any]


class InsightsResponse(BaseModel):
    period: PeriodOut
    previous_period: PeriodOut
    status: Status
    # Orders in the period
    orders: int
    # Insights found before the MAX_INSIGHTS cut
    total: int
    insights: list[InsightOut]


class ForecastParamsOut(BaseModel):
    window_days: int
    min_history_days: int
    band_sigma: float
    demand_days: int


class HistoryPointOut(BaseModel):
    date: str
    revenue: float
    units: int


class ForecastPointOut(BaseModel):
    date: str
    revenue: float
    revenue_low: float
    revenue_high: float
    units: float
    units_low: float
    units_high: float


class ForecastTotalsOut(BaseModel):
    revenue: float
    units: float


class ForecastModelOut(BaseModel):
    # Change of the trend per day (DP or units)
    trend_per_day: float
    # Monday first; 1.2 = this weekday sells 20 % above the trend
    weekday_coefficients: list[float]
    residual_std: float


class ForecastModelsOut(BaseModel):
    revenue: ForecastModelOut
    units: ForecastModelOut


class DemandOut(BaseModel):
    product_id: str
    title: str
    # Units sold in the history window
    units_history: int
    share_pct: float | None
    # Expected units over the next `demand_days` days, and the same rounded up
    expected_units: float
    suggested_stock: int


class ForecastResponse(BaseModel):
    method: str
    status: Status
    horizon: int
    # Days from the first order ever to the last history day
    history_days: int
    params: ForecastParamsOut
    history: list[HistoryPointOut]
    forecast: list[ForecastPointOut]
    totals: ForecastTotalsOut | None
    models: ForecastModelsOut | None
    top_products: list[DemandOut]
