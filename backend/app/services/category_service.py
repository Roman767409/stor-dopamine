from typing import Any, NoReturn

from fastapi import HTTPException
from sqlalchemy import null
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.lang import DEFAULT_LANG, SUPPORTED_LANGS, localized
from app.models import Category, User
from app.repositories import category_repository
from app.schemas.categories import CategoryCreate, CategoryReplace
from app.services import audit_service

ENTITY_TYPE = "category"

# Editable fields, in a stable order for audit details
EDITABLE_FIELDS = ("name", "slug", "name_i18n")

# Unique constraints of the categories table -> the field that is already taken
UNIQUE_CONSTRAINTS = {"categories_name_key": "name", "categories_slug_key": "slug"}


# Category list for the catalog filter; names are in the request language
def list_categories(db: Session, lang: str = DEFAULT_LANG) -> list[dict]:
    return [
        {
            "id": row.id,
            "name": localized(row.name_i18n, row.name, lang),
            "slug": row.slug,
            "products_count": row.products_count,
        }
        for row in category_repository.list_with_active_counts(db, lang)
    ]


# Runs inside "except IntegrityError": a taken name or slug becomes a clear 409,
# any other violation is an unexpected error and is raised as it is
def _raise_conflict(db: Session, exc: IntegrityError) -> NoReturn:
    db.rollback()
    field = UNIQUE_CONSTRAINTS.get(exc.orig.diag.constraint_name)
    if field is None:
        raise exc
    raise HTTPException(
        status_code=409,
        detail={
            "code": "CATEGORY_ALREADY_EXISTS",
            "message": f"A category with this {field} already exists",
            "details": {"field": field},
        },
    ) from exc


# Category locked until the end of the transaction, or 404
def _get_locked(db: Session, category_id: int) -> Category:
    category = category_repository.get_by_id(db, category_id, for_update=True)
    if category is None:
        raise HTTPException(
            status_code=404,
            detail={"code": "CATEGORY_NOT_FOUND", "message": "Category not found"},
        )
    return category


def _snapshot(category: Category) -> dict[str, Any]:
    return {field: getattr(category, field) for field in EDITABLE_FIELDS}


# Admin view: the base name plus every translation (None where missing)
def _to_admin_dict(db: Session, category: Category) -> dict:
    translations = category.name_i18n
    return {
        "id": category.id,
        "name": category.name,
        "slug": category.slug,
        "name_i18n": (
            {lang: translations.get(lang) for lang in SUPPORTED_LANGS}
            if translations
            else None
        ),
        "products_count": category_repository.count_products(
            db, category.id, active_only=True
        ),
    }


# Creates a category and its audit entry in one transaction
def create_category(
    db: Session, data: CategoryCreate, actor: User, request_id: str | None
) -> dict:
    values = data.model_dump()
    if values["name_i18n"] is None:
        # SQL NULL; a plain None would be stored as a JSON null
        values["name_i18n"] = null()
    try:
        category = category_repository.create(db, Category(**values))
    except IntegrityError as exc:
        _raise_conflict(db, exc)

    audit_service.record(
        db,
        actor=actor,
        action="CATEGORY_CREATED",
        entity_type=ENTITY_TYPE,
        entity_id=category.id,
        details=data.model_dump(),
        request_id=request_id,
    )
    db.commit()
    return _to_admin_dict(db, category)


# Replaces the category; audits only the fields that really changed
def replace_category(
    db: Session,
    category_id: int,
    data: CategoryReplace,
    actor: User,
    request_id: str | None,
) -> dict:
    category = _get_locked(db, category_id)
    old, new = _snapshot(category), data.model_dump()
    changes = {
        field: {"old": old[field], "new": new[field]}
        for field in EDITABLE_FIELDS
        if old[field] != new[field]
    }
    if not changes:
        # Nothing to save: return the current state and release the row lock
        result = _to_admin_dict(db, category)
        db.rollback()
        return result

    for field in changes:
        setattr(category, field, null() if new[field] is None else new[field])
    try:
        db.flush()
    except IntegrityError as exc:
        _raise_conflict(db, exc)

    audit_service.record(
        db,
        actor=actor,
        action="CATEGORY_UPDATED",
        entity_type=ENTITY_TYPE,
        entity_id=category.id,
        details={"changes": changes},
        request_id=request_id,
    )
    db.commit()
    return _to_admin_dict(db, category)


# Deletes an empty category. Deactivated products count too: they still belong to
# the category, and past orders refer to them.
def delete_category(
    db: Session, category_id: int, actor: User, request_id: str | None
) -> None:
    category = _get_locked(db, category_id)
    products_count = category_repository.count_products(
        db, category_id, active_only=False
    )
    if products_count:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail={
                "code": "CATEGORY_NOT_EMPTY",
                "message": (
                    "The category still has products (inactive ones count too); "
                    "move them to another category first"
                ),
                "details": {"products_count": products_count},
            },
        )

    # The row disappears, so the audit entry keeps what it was
    details = _snapshot(category)
    category_repository.delete(db, category)
    audit_service.record(
        db,
        actor=actor,
        action="CATEGORY_DELETED",
        entity_type=ENTITY_TYPE,
        entity_id=category_id,
        details=details,
        request_id=request_id,
    )
    db.commit()
