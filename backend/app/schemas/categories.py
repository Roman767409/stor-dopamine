from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.schemas.admin_products import I18nTextIn, I18nTextOut, clean_i18n

# Lengths of the categories.name and categories.slug columns
NAME_MAX_LENGTH = 80
SLUG_MAX_LENGTH = 100

Name = Annotated[str, Field(min_length=1, max_length=NAME_MAX_LENGTH)]
# The slug is used in URLs: lower-case words joined with "-", e.g. "phones-tablets"
Slug = Annotated[
    str, Field(max_length=SLUG_MAX_LENGTH, pattern=r"^[a-z0-9]+(-[a-z0-9]+)*$")
]


# Category with the number of active products in it
class CategoryOut(BaseModel):
    id: int
    name: str
    slug: str
    products_count: int


# Category as seen by an admin: name is the base (untranslated) text, the
# translations are separate
class AdminCategoryDetailOut(CategoryOut):
    name_i18n: I18nTextOut | None


# Body of POST /api/categories
class CategoryCreate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    name: Name
    slug: Slug
    name_i18n: I18nTextIn | None = None

    # PostgreSQL text and JSONB cannot store NUL characters
    @field_validator("name", mode="after")
    @classmethod
    def check_name(cls, value):
        if "\x00" in value:
            raise ValueError("Name contains an invalid character")
        return value

    @field_validator("name_i18n", mode="after")
    @classmethod
    def check_name_i18n(cls, value):
        if value and any("\x00" in text for text in value.values()):
            raise ValueError("Translations contain an invalid character")
        return clean_i18n(value, NAME_MAX_LENGTH)


# Body of PUT /api/categories/{id}: the full category. name_i18n must be sent too
# (null clears it), so that a forgotten field never erases the translations.
class CategoryReplace(CategoryCreate):
    name_i18n: I18nTextIn | None
