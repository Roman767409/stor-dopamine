from sqlalchemy import and_, func, select
from sqlalchemy.engine import Row
from sqlalchemy.orm import Session

from app.core.lang import DEFAULT_LANG, localized_sql
from app.models import Category, Product

# NOTE: no db.commit() here; transactions belong to the services.


# All categories sorted by name in the request language, with the number of active
# products in each. LEFT JOIN keeps categories without active products (count 0).
def list_with_active_counts(db: Session, lang: str = DEFAULT_LANG) -> list[Row]:
    return list(
        db.execute(
            select(
                Category.id,
                Category.name,
                Category.name_i18n,
                Category.slug,
                func.count(Product.id).label("products_count"),
            )
            .outerjoin(
                Product,
                and_(Product.category_id == Category.id, Product.is_active.is_(True)),
            )
            # Grouping by the primary key covers the other category columns
            .group_by(Category.id)
            .order_by(
                localized_sql(Category.name_i18n, Category.name, lang), Category.id
            )
        ).all()
    )


# Category by id, or None.
# for_update locks the row: concurrent admin edits wait, and so does adding a
# product to the category (its foreign key check needs the same row).
def get_by_id(
    db: Session, category_id: int, *, for_update: bool = False
) -> Category | None:
    return db.get(Category, category_id, with_for_update=for_update or None)


# Products of the category; active_only=False also counts the deactivated ones
def count_products(db: Session, category_id: int, *, active_only: bool) -> int:
    query = (
        select(func.count()).select_from(Product).where(Product.category_id == category_id)
    )
    if active_only:
        query = query.where(Product.is_active.is_(True))
    return db.scalar(query) or 0


# Add a new category to the session and flush so the id is set
def create(db: Session, category: Category) -> Category:
    db.add(category)
    db.flush()
    return category


# Delete the category row
def delete(db: Session, category: Category) -> None:
    db.delete(category)
    db.flush()
