import math
from typing import Any

from google import genai
from google.genai import errors, types

from app.services.llm.base import LLMMessage, LLMUnavailable, describe_error

# Short answers only: DopaBot replies in up to 4 sentences
MAX_OUTPUT_TOKENS = 400
TEMPERATURE = 0.4

# The SDK sends the client timeout to the API as the server deadline
# (X-Server-Timeout), and the Gemini API rejects a deadline under 10 s with
# HTTP 400 "Manually set deadline ... is too short". The header is set here,
# never below this minimum (the SDK keeps a header that is already set), so the
# client timeout can stay shorter and still bounds the call.
MIN_SERVER_DEADLINE_SECONDS = 10

# Gemini calls the assistant role "model"
_ROLES = {"user": "user", "assistant": "model"}


# Gemini through the official google-genai SDK.
# `client` is for tests: a fake with .models.generate_content(...).
class GeminiProvider:
    def __init__(
        self,
        api_key: str,
        model: str,
        timeout_seconds: float,
        client: Any = None,
    ):
        self._model = model
        # Only to remove the key from error details; never shown (see __repr__)
        self._secrets = (api_key,)
        server_deadline = max(math.ceil(timeout_seconds), MIN_SERVER_DEADLINE_SECONDS)
        self._client = client or genai.Client(
            api_key=api_key,
            vertexai=False,
            http_options=types.HttpOptions(
                timeout=int(timeout_seconds * 1000),  # milliseconds
                headers={"X-Server-Timeout": str(server_deadline)},
                # No retries: the timeout must bound the whole call
                retry_options=types.HttpRetryOptions(attempts=1),
            ),
        )

    def __repr__(self) -> str:
        return f"GeminiProvider(model={self._model!r})"

    def generate(self, system: str, messages: list[LLMMessage]) -> str:
        config = types.GenerateContentConfig(
            system_instruction=system,
            max_output_tokens=MAX_OUTPUT_TOKENS,
            temperature=TEMPERATURE,
        )
        try:
            response = self._client.models.generate_content(
                model=self._model, contents=to_contents(messages), config=config
            )
        except errors.APIError as exc:
            # 429 (quota), 4xx (bad key, bad model, bad request) and 5xx
            raise LLMUnavailable(
                f"http_{exc.code}", describe_error(exc, self._secrets)
            ) from None
        except Exception as exc:  # network errors, timeouts, SDK errors
            raise LLMUnavailable(
                type(exc).__name__, describe_error(exc, self._secrets)
            ) from None

        feedback = getattr(response, "prompt_feedback", None)
        if feedback is not None and getattr(feedback, "block_reason", None):
            raise LLMUnavailable("blocked", f"block_reason={feedback.block_reason}")
        try:
            text = response.text
        except Exception as exc:
            raise LLMUnavailable(
                "bad_response", describe_error(exc, self._secrets)
            ) from None
        if not text or not text.strip():
            # Includes answers stopped by the safety filters (no text parts)
            raise LLMUnavailable("empty")
        return text.strip()


# Provider-neutral messages -> Gemini contents. Consecutive messages of the same
# role become one turn with several parts (e.g. the data block + the question).
def to_contents(messages: list[LLMMessage]) -> list[types.Content]:
    contents: list[types.Content] = []
    for message in messages:
        role = _ROLES[message.role]
        part = types.Part(text=message.text)
        if contents and contents[-1].role == role:
            contents[-1].parts.append(part)
        else:
            contents.append(types.Content(role=role, parts=[part]))
    return contents
