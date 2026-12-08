import re
from datetime import datetime
from decimal import Decimal
from typing import Annotated, Any

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.core.lang import SUPPORTED_LANGS
from app.models import SELLER_MAX_LENGTH

# The products.title column is String(120); a longer title would fail in the DB
TITLE_MAX_LENGTH = 120
IMAGE_URL_MAX_LENGTH = 500
SPECS_MAX_KEYS = 12
SPEC_VALUE_MAX_LENGTH = 80
SPEC_KEY_PATTERN = re.compile(r"[a-z][a-z0-9_]{0,39}")

Title = Annotated[str, Field(min_length=1, max_length=TITLE_MAX_LENGTH)]
Price = Annotated[Decimal, Field(gt=0, max_digits=12, decimal_places=2)]
# Purchase cost; 0 is allowed (e.g. a free sample), negative is not
CostPrice = Annotated[Decimal, Field(ge=0, max_digits=12, decimal_places=2)]
CategoryId = Annotated[int, Field(ge=1)]
ImageUrl = Annotated[str, Field(max_length=IMAGE_URL_MAX_LENGTH)]
Seller = Annotated[str, Field(max_length=SELLER_MAX_LENGTH)]

# Spec code -> text, or {"en", "pl", "uk"} when the text depends on the language
SpecsIn = dict[str, str | dict[str, str]]

# Translations as sent by the admin form: {"en": "...", "pl": "...", "uk": "..."}
I18nTextIn = dict[str, str]


# Validates a translations object: only en/pl/uk keys, values trimmed, empty values
# dropped, optional length limit. Returns None when no translation is left.
def clean_i18n(value: dict[str, str] | None, max_length: int | None) -> dict[str, str] | None:
    if value is None:
        return None
    unknown = sorted(set(value) - set(SUPPORTED_LANGS))
    if unknown:
        raise ValueError(
            f"Unsupported language keys: {', '.join(unknown)} "
            f"(allowed: {', '.join(SUPPORTED_LANGS)})"
        )
    cleaned: dict[str, str] = {}
    for lang in SUPPORTED_LANGS:
        text = value.get(lang, "").strip()
        if not text:
            continue
        if max_length is not None and len(text) > max_length:
            raise ValueError(f"'{lang}' must be at most {max_length} characters")
        cleaned[lang] = text
    return cleaned or None


# PostgreSQL text and JSONB cannot store NUL characters
def _reject_nul(field: str, text: str) -> None:
    if "\x00" in text:
        raise ValueError(f"'{field}' contains an invalid character")


# The value is already trimmed by the model config; an empty seller means "no seller"
def clean_seller(value: str | None) -> str | None:
    if value:
        _reject_nul("seller", value)
    return value or None


def _clean_spec_text(field: str, text: Any) -> str:
    if not isinstance(text, str):
        raise ValueError(f"'{field}' must be a string")
    text = text.strip()
    if not text:
        raise ValueError(f"'{field}' must not be empty")
    if len(text) > SPEC_VALUE_MAX_LENGTH:
        raise ValueError(
            f"'{field}' must be at most {SPEC_VALUE_MAX_LENGTH} characters"
        )
    _reject_nul(field, text)
    return text


# Validates product specs and trims the values. An empty object means "no specs" (None).
def clean_specs(value: Any) -> dict[str, str | dict[str, str]] | None:
    if value is None:
        return None
    if not isinstance(value, dict):
        raise ValueError("Specs must be an object")
    if len(value) > SPECS_MAX_KEYS:
        raise ValueError(f"Specs must have at most {SPECS_MAX_KEYS} keys")
    cleaned: dict[str, str | dict[str, str]] = {}
    for code, spec in value.items():
        if not SPEC_KEY_PATTERN.fullmatch(code):
            raise ValueError(
                "Spec keys must be snake_case: a-z, 0-9 and _, starting with a "
                "letter, at most 40 characters"
            )
        if not isinstance(spec, dict):
            cleaned[code] = _clean_spec_text(code, spec)
            continue
        if not spec:
            raise ValueError(f"'{code}' must have at least one translation")
        if set(spec) - set(SUPPORTED_LANGS):
            raise ValueError(
                f"'{code}' has unsupported language keys "
                f"(allowed: {', '.join(SUPPORTED_LANGS)})"
            )
        cleaned[code] = {
            lang: _clean_spec_text(f"{code}.{lang}", text)
            for lang, text in spec.items()
        }
    return cleaned or None


# Translations in admin responses: all three keys, null where there is no translation
class I18nTextOut(BaseModel):
    en: str | None = None
    pl: str | None = None
    uk: str | None = None


# Category embedded in an admin product
class AdminCategoryOut(BaseModel):
    id: int
    name: str
    slug: str


# Product as seen by an admin (active or not).
# title and description are the base (untranslated) texts; translations are separate.
class AdminProductOut(BaseModel):
    id: str
    title: str
    description: str
    title_i18n: I18nTextOut | None
    description_i18n: I18nTextOut | None
    price: float
    # Admin-only purchase cost; null when unknown
    cost_price: float | None
    image_url: str | None
    seller: str | None
    # Localized by Accept-Language: spec code -> text
    specs: dict[str, str] | None
    is_active: bool
    category: AdminCategoryOut
    created_at: datetime
    updated_at: datetime


# Paginated admin product list
class AdminProductListResponse(BaseModel):
    items: list[AdminProductOut]
    total: int
    page: int
    page_size: int


# Body of POST /api/admin/products
class AdminProductCreate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    title: Title
    description: str | None = None
    title_i18n: I18nTextIn | None = None
    description_i18n: I18nTextIn | None = None
    price: Price
    cost_price: CostPrice | None = None
    category_id: CategoryId
    image_url: ImageUrl | None = None
    is_active: bool = True
    seller: Seller | None = None
    specs: SpecsIn | None = None

    @field_validator("title_i18n", mode="after")
    @classmethod
    def check_title_i18n(cls, value):
        return clean_i18n(value, TITLE_MAX_LENGTH)

    @field_validator("description_i18n", mode="after")
    @classmethod
    def check_description_i18n(cls, value):
        return clean_i18n(value, None)

    @field_validator("seller", mode="after")
    @classmethod
    def check_seller(cls, value):
        return clean_seller(value)

    # "before": keys must match the pattern exactly as sent, so they are checked
    # before str_strip_whitespace could trim them
    @field_validator("specs", mode="before")
    @classmethod
    def check_specs(cls, value):
        return clean_specs(value)


# Body of PATCH /api/admin/products/{id}; only the sent fields are changed
class AdminProductUpdate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    title: Title | None = None
    description: str | None = None
    # Replaces the whole translations object; null clears it
    title_i18n: I18nTextIn | None = None
    description_i18n: I18nTextIn | None = None
    price: Price | None = None
    # null clears the cost (unknown)
    cost_price: CostPrice | None = None
    category_id: CategoryId | None = None
    image_url: ImageUrl | None = None
    is_active: bool | None = None
    # null or "" clears the seller
    seller: Seller | None = None
    # Replaces the whole specs object; null or {} clears it
    specs: SpecsIn | None = None

    # These columns are NOT NULL, so an explicit null is rejected
    # (description, cost_price, image_url, seller and specs may be cleared with null)
    @field_validator("title", "price", "category_id", "is_active", mode="after")
    @classmethod
    def not_null(cls, value):
        if value is None:
            raise ValueError("Field cannot be null")
        return value

    @field_validator("title_i18n", mode="after")
    @classmethod
    def check_title_i18n(cls, value):
        return clean_i18n(value, TITLE_MAX_LENGTH)

    @field_validator("description_i18n", mode="after")
    @classmethod
    def check_description_i18n(cls, value):
        return clean_i18n(value, None)

    @field_validator("seller", mode="after")
    @classmethod
    def check_seller(cls, value):
        return clean_seller(value)

    # "before": keys must match the pattern exactly as sent, so they are checked
    # before str_strip_whitespace could trim them
    @field_validator("specs", mode="before")
    @classmethod
    def check_specs(cls, value):
        return clean_specs(value)
