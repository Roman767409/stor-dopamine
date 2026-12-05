import hashlib
from decimal import Decimal

from app.services.payments.base import PaymentResult


# Teaching stand-in for a payment provider: no network, no money, always approves.
# The payment id is derived from the idempotency key, so a repeated charge with
# the same key returns the same id, like a real idempotent provider.
class SimulatedPaymentProvider:
    name = "simulated"

    def charge(self, amount_eur: Decimal, idempotency_key: str) -> PaymentResult:
        if amount_eur <= 0:
            raise ValueError("amount_eur must be positive")
        digest = hashlib.sha256(idempotency_key.encode()).hexdigest()[:16]
        return PaymentResult(approved=True, payment_id=f"sim_{digest}", provider=self.name)
