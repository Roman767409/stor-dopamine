from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.lang import get_lang
from app.database import get_db
from app.models import User
from app.routers.dependencies import get_optional_user
from app.schemas.recommendations import RecommendationsResponse, parse_uuid_list
from app.services import recommendation_service

router = APIRouter(prefix="/api/recommendations", tags=["recommendations"])

# Comma-separated UUIDs; 20 ids with separators fit easily, longer input is refused
_IDS_MAX_LENGTH = 1000
_IDS_DESCRIPTION = "Comma-separated product UUIDs from the browser, at most 20"


# Home page recommendations. Optional auth: guests get popular products,
# a signed-in user with signals gets personalized ones; a bad token gives 401.
@router.get("", response_model=RecommendationsResponse)
def get_recommendations(
    limit: int = Query(8, ge=1, le=12),
    favorite_ids: str | None = Query(
        None, max_length=_IDS_MAX_LENGTH, description=_IDS_DESCRIPTION
    ),
    compare_ids: str | None = Query(
        None, max_length=_IDS_MAX_LENGTH, description=_IDS_DESCRIPTION
    ),
    cart_ids: str | None = Query(
        None, max_length=_IDS_MAX_LENGTH, description=_IDS_DESCRIPTION
    ),
    db: Session = Depends(get_db),
    lang: str = Depends(get_lang),
    current_user: User | None = Depends(get_optional_user),
):
    return recommendation_service.get_recommendations(
        db,
        current_user,
        limit=limit,
        favorite_ids=parse_uuid_list(favorite_ids, "favorite_ids"),
        compare_ids=parse_uuid_list(compare_ids, "compare_ids"),
        cart_ids=parse_uuid_list(cart_ids, "cart_ids"),
        lang=lang,
    )
