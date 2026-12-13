from typing import Annotated

from fastapi import APIRouter, Depends, Path, Request, Response
from sqlalchemy.orm import Session

from app.auth import require_role
from app.core.errors import get_request_id
from app.core.lang import get_lang
from app.database import get_db
from app.models import User
from app.schemas.categories import (
    AdminCategoryDetailOut,
    CategoryCreate,
    CategoryOut,
    CategoryReplace,
)
from app.services import category_service

router = APIRouter(prefix="/api/categories", tags=["categories"])

require_admin = require_role("admin")

# categories.id is a 32-bit integer; a bigger number would fail in the database
CategoryId = Annotated[int, Path(ge=1, le=2**31 - 1)]


# Public list of categories sorted by name, with active product counts
@router.get("", response_model=list[CategoryOut])
def list_categories(db: Session = Depends(get_db), lang: str = Depends(get_lang)):
    return category_service.list_categories(db, lang)


@router.post("", status_code=201, response_model=AdminCategoryDetailOut)
def create_category(
    body: CategoryCreate,
    request: Request,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    return category_service.create_category(db, body, admin, get_request_id(request))


@router.put("/{category_id}", response_model=AdminCategoryDetailOut)
def replace_category(
    category_id: CategoryId,
    body: CategoryReplace,
    request: Request,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    return category_service.replace_category(
        db, category_id, body, admin, get_request_id(request)
    )


# Only an empty category can be deleted; otherwise 409 CATEGORY_NOT_EMPTY
@router.delete("/{category_id}", status_code=204)
def delete_category(
    category_id: CategoryId,
    request: Request,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    category_service.delete_category(db, category_id, admin, get_request_id(request))
    return Response(status_code=204)
