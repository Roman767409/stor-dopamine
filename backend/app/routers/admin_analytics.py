from datetime import date
from typing import Literal

from fastapi import APIRouter, Depends, Query, Request, Response
from sqlalchemy.orm import Session

from app.auth import require_role
from app.core.errors import get_request_id
from app.core.lang import get_lang
from app.database import get_db
from app.models import User
from app.schemas.admin_analytics import AdminAnalyticsResponse
from app.schemas.sales_analytics import (
    ForecastResponse,
    InsightsResponse,
    ProductsResponse,
    SummaryResponse,
)
from app.services import admin_analytics_service, sales_analytics_service
from app.services.analytics_rules import FORECAST_HORIZONS
from app.services.sales_analytics_service import Period

router = APIRouter(prefix="/api/admin", tags=["admin"])

require_admin = require_role("admin")

SortField = Literal["units", "revenue", "profit", "growth"]
SortOrder = Literal["asc", "desc"]


# Store-wide statistics; `days` sets the period for *_in_period, new_users and by_day
@router.get("/analytics", response_model=AdminAnalyticsResponse)
def get_analytics(
    days: int = Query(30, ge=1, le=365),
    db: Session = Depends(get_db),
    _admin: User = Depends(require_admin),
    lang: str = Depends(get_lang),
):
    return admin_analytics_service.get_analytics(db, days, lang)


# Admin endpoints list the admin dependency first, so a guest gets 401 and a
# client 403 before any 422 about the parameters.


# `from` and `to` are UTC dates, both included; default: the last 30 days.
# The previous period of the same length is used for comparisons.
def analytics_period(
    date_from: date | None = Query(None, alias="from"),
    date_to: date | None = Query(None, alias="to"),
) -> Period:
    return sales_analytics_service.resolve_period(date_from, date_to)


# KPIs of the period and the previous one, daily series, categories, sellers, Extras
@router.get("/analytics/summary", response_model=SummaryResponse)
def get_summary(
    _admin: User = Depends(require_admin),
    period: Period = Depends(analytics_period),
    db: Session = Depends(get_db),
    lang: str = Depends(get_lang),
):
    return sales_analytics_service.get_summary(db, period, lang)


# Sales of every product (active by default, also without sales) with ABC classes
@router.get("/analytics/products", response_model=ProductsResponse)
def get_products(
    _admin: User = Depends(require_admin),
    period: Period = Depends(analytics_period),
    sort: SortField = Query("revenue"),
    order: SortOrder = Query("desc"),
    limit: int = Query(50, ge=1, le=500),
    category_id: int | None = Query(None, ge=1),
    include_inactive: bool = Query(False),
    db: Session = Depends(get_db),
    lang: str = Depends(get_lang),
):
    return sales_analytics_service.get_products(
        db,
        period,
        sort=sort,
        order=order,
        limit=limit,
        category_id=category_id,
        include_inactive=include_inactive,
        lang=lang,
    )


# Rule-based advice (codes and numbers; the frontend words them)
@router.get("/analytics/insights", response_model=InsightsResponse)
def get_insights(
    _admin: User = Depends(require_admin),
    period: Period = Depends(analytics_period),
    db: Session = Depends(get_db),
    lang: str = Depends(get_lang),
):
    return sales_analytics_service.get_insights(db, period, lang)


# Daily revenue and units forecast; `to` is the last history day (default: yesterday)
@router.get("/analytics/forecast", response_model=ForecastResponse)
def get_forecast(
    _admin: User = Depends(require_admin),
    horizon: int = Query(14, description=f"One of {FORECAST_HORIZONS}"),
    date_to: date | None = Query(None, alias="to"),
    db: Session = Depends(get_db),
    lang: str = Depends(get_lang),
):
    sales_analytics_service.check_horizon(horizon)
    return sales_analytics_service.get_forecast(db, horizon, date_to, lang)


# CSV for Excel (UTF-8 with BOM); the same filters as the JSON endpoints.
# Every export is recorded in the audit log (ANALYTICS_EXPORTED).
@router.get("/analytics/export")
def export_analytics(
    request: Request,
    admin: User = Depends(require_admin),
    type: Literal["products", "daily"] = Query(...),
    period: Period = Depends(analytics_period),
    sort: SortField = Query("revenue"),
    order: SortOrder = Query("desc"),
    category_id: int | None = Query(None, ge=1),
    include_inactive: bool = Query(False),
    db: Session = Depends(get_db),
    lang: str = Depends(get_lang),
):
    filename, content = sales_analytics_service.export_csv(
        db,
        period,
        export_type=type,
        actor=admin,
        request_id=get_request_id(request),
        sort=sort,
        order=order,
        category_id=category_id,
        include_inactive=include_inactive,
        lang=lang,
    )
    return Response(
        content=content,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
