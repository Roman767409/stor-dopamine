from fastapi import APIRouter, Depends

from app.auth import get_current_user
from app.models import User
from app.schemas.wallet import WalletBalanceResponse
from app.services import auth_service

router = APIRouter(prefix="/api/wallet", tags=["wallet"])


# The same balance as in GET /api/auth/me, without the rest of the profile
@router.get("/balance", response_model=WalletBalanceResponse)
def get_balance(current_user: User = Depends(get_current_user)):
    return {"virtual_balance": auth_service.user_to_dict(current_user)["virtual_balance"]}
