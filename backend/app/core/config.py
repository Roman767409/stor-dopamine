"""Settings of the DopaBot AI mode, read from environment variables (.env).

They are read on every call, so a test (or an operator) can change them without
re-importing the app. The API key is excluded from repr() so it never ends up in
logs or tracebacks by accident.
"""

import os
from dataclasses import dataclass, field

from dotenv import load_dotenv

load_dotenv()

DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite"
DEFAULT_TIMEOUT_SECONDS = 8.0
DEFAULT_RATE_PER_MINUTE = 10

_TRUE = {"1", "true", "yes", "on"}
_FALSE = {"0", "false", "no", "off"}


@dataclass(frozen=True)
class AIChatSettings:
    api_key: str = field(repr=False)
    model: str
    enabled: bool
    timeout_seconds: float
    rate_per_minute: int

    # AI mode needs the switch on, a key and a non-zero rate
    @property
    def is_available(self) -> bool:
        return self.enabled and bool(self.api_key) and self.rate_per_minute > 0


def _bool(name: str, default: bool) -> bool:
    value = os.getenv(name, "").strip().lower()
    if value in _TRUE:
        return True
    if value in _FALSE:
        return False
    return default


# A bad or non-positive number falls back to the default
def _positive_number(name: str, default, cast):
    try:
        value = cast(os.getenv(name, "").strip())
    except ValueError:
        return default
    return value if value > 0 else default


def get_ai_chat_settings() -> AIChatSettings:
    rate = os.getenv("AI_CHAT_RATE_PER_MINUTE", "").strip()
    return AIChatSettings(
        api_key=os.getenv("GEMINI_API_KEY", "").strip(),
        model=os.getenv("GEMINI_MODEL", "").strip() or DEFAULT_GEMINI_MODEL,
        enabled=_bool("AI_CHAT_ENABLED", True),
        timeout_seconds=_positive_number(
            "AI_CHAT_TIMEOUT_SECONDS", DEFAULT_TIMEOUT_SECONDS, float
        ),
        # 0 is allowed here and turns the AI mode off
        rate_per_minute=int(rate) if rate.isdigit() else DEFAULT_RATE_PER_MINUTE,
    )
