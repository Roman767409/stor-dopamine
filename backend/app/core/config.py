"""Settings read from environment variables (.env locally, the dashboard on a host).

- Database URL and CORS origins: read once at startup by app/database.py,
  alembic/env.py and app/main.py.
- DopaBot AI mode: read on every call, so a test (or an operator) can change them
  without re-importing the app. The API key is excluded from repr() so it never
  ends up in logs or tracebacks by accident.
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

# Frontend dev server (npm run dev) under both local names
DEFAULT_CORS_ORIGINS = ("http://localhost:5173", "http://127.0.0.1:5173")

# Schemes that mean "PostgreSQL" without a driver. Hosts such as Render hand out
# postgres:// or postgresql://; SQLAlchemy 2 rejects the first, so both are pinned
# to psycopg2, the driver in requirements.txt.
_POSTGRES_SCHEMES = ("postgres://", "postgresql://")
_POSTGRES_DRIVER_SCHEME = "postgresql+psycopg2://"


def normalize_database_url(url: str | None) -> str:
    """The DATABASE_URL with an explicit psycopg2 driver; other URLs are kept as they are."""
    url = (url or "").strip()
    if not url:
        raise RuntimeError("DATABASE_URL is not set (see backend/.env.example)")
    for scheme in _POSTGRES_SCHEMES:
        if url.startswith(scheme):
            return _POSTGRES_DRIVER_SCHEME + url[len(scheme):]
    return url


def get_database_url() -> str:
    return normalize_database_url(os.getenv("DATABASE_URL"))


def parse_cors_origins(value: str | None) -> list[str]:
    """Origins from a comma-separated list; unset or blank means the local dev server.

    A browser sends the Origin header without a trailing slash, so one typed by
    mistake ("https://site.onrender.com/") is dropped to still match.
    """
    origins = [item.strip().rstrip("/") for item in (value or "").split(",")]
    origins = [origin for origin in origins if origin]
    return origins or list(DEFAULT_CORS_ORIGINS)


def get_cors_origins() -> list[str]:
    return parse_cors_origins(os.getenv("CORS_ORIGINS"))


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
