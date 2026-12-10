from typing import Literal

from pydantic import BaseModel, Field, field_validator

from app.services.extras_catalog import THEME_IDS

# Amounts are Decimal in the services; as everywhere in this API they are sent as
# JSON numbers (DP and EUR with at most 2 decimals).


class ThemeItem(BaseModel):
    id: str
    # Simulated real-money price; null for the free classic theme
    price_eur: float | None
    owned: bool
    active: bool


class PackItem(BaseModel):
    id: str
    kind: Literal["paid", "ad"]
    dp_amount: float
    # Simulated real-money price; null for the ad pack
    price_eur: float | None


class AdState(BaseModel):
    daily_limit: int
    remaining: int
    # When the next reward becomes possible; null if one is available now
    next_available_at: str | None
    min_seconds: int
    reward_dp: float


class ExtrasOverviewResponse(BaseModel):
    is_simulation: bool
    balance: float
    active_theme: str
    themes: list[ThemeItem]
    packs: list[PackItem]
    ads: AdState


class PackPurchaseResponse(BaseModel):
    pack_id: str
    dp_amount: float
    price_eur: float
    currency: str
    payment_id: str
    new_balance: float


class ThemeStateResponse(BaseModel):
    active_theme: str
    owned_themes: list[str]
    new_balance: float


# Theme purchase: the state plus the simulated payment. price_eur and payment_id are
# null only when an old purchase (bought with DP before the card payment) is replayed.
class ThemePurchaseResponse(ThemeStateResponse):
    theme: str
    price_eur: float | None
    currency: str
    payment_id: str | None


class AdStartResponse(BaseModel):
    ad_token: str
    min_seconds: int
    expires_in: int
    reward_dp: float


class AdCompleteRequest(BaseModel):
    ad_token: str = Field(min_length=1, max_length=2048)


class AdCompleteResponse(BaseModel):
    dp_amount: float
    new_balance: float
    ads: AdState


class ThemeChangeRequest(BaseModel):
    theme: str

    @field_validator("theme")
    @classmethod
    def theme_is_known(cls, value: str) -> str:
        if value not in THEME_IDS:
            raise ValueError(f"Theme must be one of: {', '.join(THEME_IDS)}")
        return value
