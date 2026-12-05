from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.database import get_db
from app.models import User
from app.schemas.chat import ChatRequest, ChatResponse
from app.services import ai_chat_service

router = APIRouter(prefix="/api/chat", tags=["chat"])


# DopaBot reply for the current user (any role): the AI model when it is
# available, otherwise the rule-based bot. Messages are not stored or logged.
# Always 200 for a valid request: AI failures fall back to the rules quietly.
@router.post("", response_model=ChatResponse)
def chat(
    body: ChatRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return ai_chat_service.reply(
        db,
        current_user,
        body.message,
        body.lang,
        history=[(item.role, item.text) for item in body.history],
    )
