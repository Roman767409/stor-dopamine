"""Extras catalog: a teaching model of in-app monetization, kept in code (no table).

Nothing here costs real money: the EUR prices of the paid pack and of the winter
theme are charged by SimulatedPaymentProvider, which always approves, and the "ad"
is a timer in the UI.
Amounts are Decimal.
"""

from dataclasses import dataclass
from datetime import timedelta
from decimal import Decimal
from typing import Literal

# Free theme every user has; it is never stored in users.owned_themes
DEFAULT_THEME = "classic"


@dataclass(frozen=True)
class Theme:
    id: str
    # Simulated real-money price, paid with the test card (no DP are spent)
    price_eur: Decimal


@dataclass(frozen=True)
class DpPack:
    id: str
    kind: Literal["paid", "ad"]
    dp_amount: Decimal
    # Simulated real-money price; None for the pack earned by watching an ad
    price_eur: Decimal | None = None


# Themes that can be bought (simulated card payment)
THEMES: dict[str, Theme] = {
    "winter": Theme(id="winter", price_eur=Decimal("5.00")),
}

# Every theme id the API accepts, in display order
THEME_IDS: tuple[str, ...] = (DEFAULT_THEME, *THEMES)

PAID_PACK = DpPack(
    id="dp_pack_paid", kind="paid", dp_amount=Decimal("1000.00"), price_eur=Decimal("2.00")
)
AD_PACK = DpPack(id="dp_pack_ad", kind="ad", dp_amount=Decimal("1000.00"))
PACKS: tuple[DpPack, ...] = (PAID_PACK, AD_PACK)

# Ad rewards: at most AD_DAILY_LIMIT in any sliding AD_WINDOW
AD_DAILY_LIMIT = 3
AD_WINDOW = timedelta(hours=24)
# The ad must be "watched" for AD_MIN_SECONDS; a 1 s clock tolerance is allowed
AD_MIN_SECONDS = 5
AD_CLOCK_SKEW_SECONDS = 1
# Lifetime of the signed ad session token
AD_TOKEN_TTL_SECONDS = 120
