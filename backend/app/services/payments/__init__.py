"""Payment providers behind one interface (see base.PaymentProvider)."""

from app.services.payments.base import PaymentProvider, PaymentResult
from app.services.payments.simulated import SimulatedPaymentProvider

__all__ = ["PaymentProvider", "PaymentResult", "SimulatedPaymentProvider", "get_payment_provider"]

_provider = SimulatedPaymentProvider()


# FastAPI dependency: the provider in use. Only the simulated one exists;
# tests replace it through app.dependency_overrides.
def get_payment_provider() -> PaymentProvider:
    return _provider
