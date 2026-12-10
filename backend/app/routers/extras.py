"""Extras: a simulated monetization section. No real money, cards or ads.

The purchase endpoints take no request body: card numbers, CVC and other payment
data are never accepted, so they cannot be stored or logged either.
"""

from fastapi import APIRouter, Depends, Header, Request, Response
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.core.errors import get_request_id
from app.database import get_db
from app.models import User
from app.schemas.extras import (
    AdCompleteRequest,
    AdCompleteResponse,
    AdStartResponse,
    ExtrasOverviewResponse,
    PackPurchaseResponse,
    ThemeChangeRequest,
    ThemePurchaseResponse,
    ThemeStateResponse,
)
from app.services import extras_service
from app.services.payments import PaymentProvider, get_payment_provider

router = APIRouter(prefix="/api/extras", tags=["extras"])


# Same rules as the checkout header
def idempotency_key_header(
    idempotency_key: str = Header(..., alias="Idempotency-Key", min_length=8, max_length=64),
) -> str:
    return idempotency_key


# Catalog with the current user's themes and ad rewards left
@router.get("", response_model=ExtrasOverviewResponse)
def get_extras(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return extras_service.get_overview(db, current_user)


# Paid DP pack (simulated payment): 201 for a new purchase, 200 for a repeated key
@router.post("/packs/dp_pack_paid/purchase", status_code=201, response_model=PackPurchaseResponse)
def purchase_paid_pack(
    request: Request,
    response: Response,
    idempotency_key: str = Depends(idempotency_key_header),
    provider: PaymentProvider = Depends(get_payment_provider),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result, created = extras_service.purchase_paid_pack(
        db, current_user.id, idempotency_key, provider, request_id=get_request_id(request)
    )
    response.status_code = 201 if created else 200
    return result


# Starts a simulated ad: a signed session token to send back after min_seconds
@router.post("/ads/start", response_model=AdStartResponse)
def start_ad(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return extras_service.start_ad(db, current_user)


# Finishes the ad and grants the DP reward
@router.post("/ads/complete", response_model=AdCompleteResponse)
def complete_ad(
    body: AdCompleteRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return extras_service.complete_ad(
        db, current_user.id, body.ad_token, request_id=get_request_id(request)
    )


# Buys a theme with a simulated card payment: 201 for a new purchase, 200 for a
# repeated key. As for the paid pack, any card data in the body is ignored.
@router.post("/themes/{theme_id}/purchase", status_code=201, response_model=ThemePurchaseResponse)
def purchase_theme(
    theme_id: str,
    request: Request,
    response: Response,
    idempotency_key: str = Depends(idempotency_key_header),
    provider: PaymentProvider = Depends(get_payment_provider),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result, created = extras_service.purchase_theme(
        db, current_user.id, theme_id, idempotency_key, provider, request_id=get_request_id(request)
    )
    response.status_code = 201 if created else 200
    return result


# Selects the active theme (only an owned one)
@router.put("/theme", response_model=ThemeStateResponse)
def set_theme(
    body: ThemeChangeRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return extras_service.set_active_theme(
        db, current_user.id, body.theme, request_id=get_request_id(request)
    )
