"""DopaBot with an AI model first and the rule-based bot as the fallback.

Flow for POST /api/chat:
1. The rule-based answer is always built (cheap, read-only). It gives intent and
   suggestions and is the reply whenever the AI mode is not used.
2. The AI mode is used only if it is enabled, a key is set, the user is within the
   per-minute limit and the question is not about the user's own data (balance,
   savings, orders): the model never receives that data, the rules bot does.
3. The model gets the system instruction, the recent history, a catalog data block
   (see chat_context: categories, the catalog, details of named products) and the
   message. Any failure gives the rules answer.

Never sent to the model: the user's email, name, id, tokens, balance or orders.
Messages are neither stored nor logged.
"""

import logging
import re
from collections.abc import Sequence
from typing import Literal

from sqlalchemy.orm import Session

from app.core.config import get_ai_chat_settings
from app.core.rate_limit import SlidingWindowRateLimiter
from app.models import User
from app.services import chat_service, llm
from app.services.chat_context import CatalogContext, context_block, find_context
from app.services.chat_prompt import DOPABOT_SYSTEM_INSTRUCTION
from app.services.llm import LLMMessage, LLMUnavailable, describe_error

logger = logging.getLogger("app.chat")

MAX_REPLY_CHARS = 800

# Answered by the rules bot even in AI mode: they need the user's own data,
# which is never sent to the model
PERSONAL_DATA_INTENTS = {"balance", "savings", "last_order"}

_EMAIL = re.compile(r"[\w.+-]+@[\w-]+(\.[\w-]+)+")
_TRACKING = re.compile(r"\bDS-[A-Z0-9]{10}\b", re.IGNORECASE)
_TOKEN = re.compile(r"\beyJ[\w-]+\.[\w-]+\.[\w-]+")
_DP_AMOUNT = re.compile(r"\d[\d\s.,]*\s?DP\b")

_rate_limiter = SlidingWindowRateLimiter()


def reply(
    db: Session,
    user: User,
    message: str,
    lang: str | None = None,
    history: Sequence[tuple[Literal["user", "bot"], str]] = (),
) -> dict:
    rules = chat_service.reply(db, user, message, lang)
    rules_answer = {**rules, "mode": "rules"}

    settings = get_ai_chat_settings()
    if not settings.is_available or rules["intent"] in PERSONAL_DATA_INTENTS:
        return rules_answer
    # Over the limit is not an error: the user just gets the rules answer
    if not _rate_limiter.allow(user.id, settings.rate_per_minute):
        return rules_answer

    reply_lang = chat_service.detect_language(message, lang)
    try:
        catalog = find_context(db, message, history, reply_lang)
        system, messages = build_request(message, history, reply_lang, catalog)
        text = llm.get_provider(settings).generate(system, messages)
    except LLMUnavailable as exc:
        # Our short code plus the error type and first line of its text, without
        # the key; the user's message is never logged
        logger.warning(
            "AI chat unavailable (%s: %s); rules reply used",
            exc.reason,
            exc.detail or "no details",
        )
        return rules_answer
    except Exception as exc:
        logger.warning(
            "AI chat failed (%s); rules reply used",
            describe_error(exc, (settings.api_key,)),
        )
        return rules_answer

    text = clip(text)
    if not text:
        return rules_answer
    return {**rules, "reply": text, "mode": "ai"}


# System instruction + messages for the provider (pure, no database access)
def build_request(
    message: str,
    history: Sequence[tuple[str, str]],
    reply_lang: str,
    catalog: CatalogContext,
) -> tuple[str, list[LLMMessage]]:
    messages = [
        LLMMessage(
            role="user" if role == "user" else "assistant",
            text=redact(text, from_bot=role != "user"),
        )
        for role, text in history
    ]
    # The conversation sent to the model starts with the user
    while messages and messages[0].role != "user":
        messages.pop(0)
    messages.append(LLMMessage(role="user", text=context_block(reply_lang, catalog)))
    messages.append(LLMMessage(role="user", text=redact(message, from_bot=False)))
    return DOPABOT_SYSTEM_INSTRUCTION, messages


# Hides personal data a client-side history may contain: emails, tracking numbers,
# tokens and, in bot messages, DP amounts (e.g. a previous balance answer)
def redact(text: str, *, from_bot: bool) -> str:
    text = _EMAIL.sub("[email]", text)
    text = _TRACKING.sub("[tracking number]", text)
    text = _TOKEN.sub("[token]", text)
    if from_bot:
        text = _DP_AMOUNT.sub("[amount]", text)
    return text


# Trims the model's answer to MAX_REPLY_CHARS characters
def clip(text: str) -> str:
    text = text.strip()
    if len(text) <= MAX_REPLY_CHARS:
        return text
    return text[: MAX_REPLY_CHARS - 1].rstrip() + "…"


# For tests: forget all counted requests
def reset_rate_limits() -> None:
    _rate_limiter.reset()
