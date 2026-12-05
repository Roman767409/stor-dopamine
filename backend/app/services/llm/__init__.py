"""Chat model providers behind one small interface (see base.LLMProvider)."""

from functools import lru_cache

from app.core.config import AIChatSettings
from app.services.llm.base import (
    LLMMessage,
    LLMProvider,
    LLMUnavailable,
    describe_error,
)

__all__ = ["LLMMessage", "LLMProvider", "LLMUnavailable", "describe_error", "get_provider"]


# The provider for the current settings; one client is reused while they stay the same.
# Only Gemini exists now; another provider (e.g. Ollama) would be chosen here.
def get_provider(settings: AIChatSettings) -> LLMProvider:
    return _gemini(settings.api_key, settings.model, settings.timeout_seconds)


@lru_cache(maxsize=1)
def _gemini(api_key: str, model: str, timeout_seconds: float) -> LLMProvider:
    # Imported lazily: the rules-only mode does not need the SDK loaded
    from app.services.llm.gemini import GeminiProvider

    return GeminiProvider(api_key, model, timeout_seconds)
