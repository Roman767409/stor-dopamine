from dataclasses import dataclass
from typing import Literal, Protocol

Role = Literal["user", "assistant"]


# One turn of the conversation sent to a model, in provider-neutral form
@dataclass(frozen=True)
class LLMMessage:
    role: Role
    text: str


MAX_DETAIL_CHARS = 300


# Any failure of a provider: network, timeout, HTTP 4xx/5xx/429, empty or blocked
# answer. `reason` is a short code chosen by us (also the exception message).
# `detail` is for the server log only: the original error type and the first line
# of its text, shortened and with the API key removed (see describe_error).
class LLMUnavailable(Exception):
    def __init__(self, reason: str, detail: str = ""):
        super().__init__(reason)
        self.reason = reason
        self.detail = detail


# "ErrorType: first line of the message", at most MAX_DETAIL_CHARS characters,
# with every secret (e.g. the API key) replaced by "[key]". Only the first line is
# kept, so multi-line errors cannot carry request data into the log.
def describe_error(exc: BaseException, secrets: tuple[str, ...] = ()) -> str:
    lines = str(exc).strip().splitlines()
    text = f"{type(exc).__name__}: {lines[0]}" if lines else type(exc).__name__
    for secret in secrets:
        if secret:
            text = text.replace(secret, "[key]")
    if len(text) > MAX_DETAIL_CHARS:
        text = text[: MAX_DETAIL_CHARS - 1] + "…"
    return text


# A chat model. Implementations: GeminiProvider (an OllamaProvider can be added
# later with the same method). generate returns non-empty text or raises
# LLMUnavailable.
class LLMProvider(Protocol):
    def generate(self, system: str, messages: list[LLMMessage]) -> str: ...
