import uuid
from typing import Literal

from fastapi.exceptions import RequestValidationError
from pydantic import BaseModel

# Max ids accepted in each of favorite_ids, compare_ids, cart_ids
MAX_SIGNAL_IDS = 20

ReasonCode = Literal[
    "popular",
    "new",
    "category_purchased",
    "category_favorite",
    "category_compared",
    "category_cart",
]


# One recommended product: the catalog list fields plus why it was picked
class RecommendationItem(BaseModel):
    id: str
    title: str
    description: str
    category: str
    category_slug: str
    price: float
    image_url: str | None
    seller: str | None
    specs: dict[str, str] | None
    reason: ReasonCode
    # Localized category name for category_* reasons, null for popular/new
    reason_category: str | None


class RecommendationsResponse(BaseModel):
    strategy: Literal["popular", "personalized"]
    items: list[RecommendationItem]


# Parses a comma-separated list of UUIDs from a query parameter.
# Empty parts ("a,,b", trailing comma) are skipped; order is kept, duplicates dropped.
# A bad UUID or more than MAX_SIGNAL_IDS values gives the usual 422.
def parse_uuid_list(raw: str | None, field: str) -> list[uuid.UUID]:
    if raw is None:
        return []
    parts = [part.strip() for part in raw.split(",") if part.strip()]
    if len(parts) > MAX_SIGNAL_IDS:
        _invalid(field, f"At most {MAX_SIGNAL_IDS} ids are allowed")
    ids: list[uuid.UUID] = []
    for part in parts:
        try:
            ids.append(uuid.UUID(part))
        except ValueError:
            _invalid(field, f"Invalid UUID: {part[:40]}")
    return list(dict.fromkeys(ids))


def _invalid(field: str, message: str) -> None:
    raise RequestValidationError(
        [{"loc": ("query", field), "msg": message, "type": "value_error"}]
    )
