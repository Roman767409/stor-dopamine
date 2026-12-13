from typing import Literal

from pydantic import BaseModel


# Balance of the current user; DP (Dopamine Points) is the only currency
class WalletBalanceResponse(BaseModel):
    virtual_balance: float
    currency: Literal["DP"] = "DP"
