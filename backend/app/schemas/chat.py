from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

MESSAGE_MAX_LENGTH = 500
MAX_SUGGESTIONS = 3
MAX_HISTORY = 6


# One earlier message of the conversation, as the chat widget shows it
class ChatHistoryItem(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    role: Literal["user", "bot"]
    text: str = Field(min_length=1, max_length=MESSAGE_MAX_LENGTH)


# Body of POST /api/chat; the message is stripped before the length check.
# lang: the client's UI language, used for the reply when the message itself
# does not show its language ("ok", "12345"); any other value gives 422.
# history: up to 6 previous messages (oldest first), used only in the AI mode.
class ChatRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    message: str = Field(min_length=1, max_length=MESSAGE_MAX_LENGTH)
    lang: Literal["en", "pl", "uk"] | None = None
    history: list[ChatHistoryItem] = Field(default_factory=list, max_length=MAX_HISTORY)


# DopaBot answer: text, recognized intent, up to 3 follow-up prompts and the mode
# that produced the text ("ai": the language model, "rules": the rule-based bot)
class ChatResponse(BaseModel):
    reply: str
    intent: str
    suggestions: list[str] = Field(default_factory=list, max_length=MAX_SUGGESTIONS)
    mode: Literal["ai", "rules"]
