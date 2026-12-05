from dataclasses import dataclass
from decimal import Decimal
from typing import Protocol


# Outcome of a charge. payment_id is the provider's reference, safe to store.
@dataclass(frozen=True)
class PaymentResult:
    approved: bool
    payment_id: str
    provider: str


# A payment provider. The app never handles card data: a real provider would
# collect it in its own hosted form and give the backend only a reference.
# charge must be idempotent: the same idempotency_key never charges twice and
# returns the same payment_id.
class PaymentProvider(Protocol):
    def charge(self, amount_eur: Decimal, idempotency_key: str) -> PaymentResult: ...
