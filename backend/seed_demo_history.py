"""Demo sales history for the admin analytics: 90 days of orders by demo buyers.

    python seed_demo_history.py --confirm

WARNING: audit_logs is append-only (UPDATE, DELETE and TRUNCATE are blocked by
triggers), so the ORDER_CREATED and other audit entries written here can never be
removed. Run this only on a separate demo database, never on a database with
real data. The script refuses to run twice (it looks for the demo buyers).

What it writes, all through the real tables:
- DEMO_BUYERS client accounts (emails demo_*@example.com, random unknown passwords),
  registered on different days, some of them inside the last 30 days;
- orders with order_items (price_at_purchase = the product price, the same
  snapshot checkout takes), status as the tracking simulation would show it, and
  an ORDER_CREATED audit entry with the same created_at (INSERT only);
- the balance changes of checkout (virtual_balance down, total_saved_amount up).
  Balances never go below zero: when a buyer cannot afford an order, a
  BALANCE_RESET (the app's own "reset to 100 000 DP") is recorded just before it;
- a few Extras events (paid DP packs, ad rewards, one theme per some buyers) with
  their balance effects, so the Extras block of the summary is not empty;
- seeded products created less than HISTORY_DAYS + 10 days ago get an older
  created_at, so the catalog looks older than its sales history.

Popularity profiles (by the seeded base title): two flat best sellers, one growing
product, one declining product, several slow ones and one product that never
sells; orders follow a weekly pattern (more on Friday to Sunday). The random
generator has a fixed seed, so the history has the same shape on every database.
"""

import argparse
import math
import random
import secrets
import string
import sys
import uuid
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from typing import Callable

from sqlalchemy import exists, select

from app.auth import hash_password
from app.core.constants import STARTING_BALANCE
from app.database import SessionLocal, engine
from app.models import AuditLog, Order, OrderItem, Product, User
from app.services import tracking_service
from app.services.extras_catalog import AD_PACK, PAID_PACK, THEMES

HISTORY_DAYS = 90
RNG_SEED = 20261208
REQUEST_ID = "demo-history"
EMAIL_DOMAIN = "example.com"
DEMO_PREFIX = "demo_"

# Average orders per day before the weekday factor
ORDERS_PER_DAY = 7.0
# Monday .. Sunday
WEEKDAY_FACTORS = (0.85, 0.85, 0.9, 1.0, 1.2, 1.45, 1.3)
# Products above this price are always bought one at a time
MULTI_UNIT_MAX_PRICE = Decimal("5000")

# (name, registered days ago); two buyers join inside the last 30 days
DEMO_BUYERS = [
    ("demo_anna", 96),
    ("demo_bohdan", 95),
    ("demo_kasia", 94),
    ("demo_marko", 92),
    ("demo_olena", 80),
    ("demo_piotr", 66),
    ("demo_sofia", 48),
    ("demo_taras", 41),
    ("demo_zofia", 24),
    ("demo_yurii", 12),
]

CITIES = [
    ("Kyiv", "01001", "Ukraine"),
    ("Lviv", "79000", "Ukraine"),
    ("Warszawa", "00-001", "Poland"),
    ("Kraków", "30-001", "Poland"),
]


# Relative daily demand of a product; x runs from 0 (HISTORY_DAYS ago) to 1 (today)
Profile = Callable[[float], float]


def flat(level: float) -> Profile:
    return lambda x: level


def growing(start: float, end: float) -> Profile:
    # Slow start, fast rise in the last weeks
    return lambda x: start + (end - start) * x**2


def declining(start: float, end: float) -> Profile:
    # Fast fall at first, then a long tail
    return lambda x: end + (start - end) * (1 - x) ** 1.5


PROFILES: dict[str, Profile] = {
    # Best sellers
    "Термокружка": flat(10),
    "Бездротові навушники": flat(8),
    # Growing: a rising star of the summer collection
    "Сонцезахисні окуляри Veltano Sport": growing(0.5, 14),
    # Declining: lost to the new models
    "Смарт-годинник": declining(9, 0.3),
    # Steady middle
    "Механічна клавіатура": flat(3),
    "Рюкзак для ноутбука": flat(2.5),
    "Худі оверсайз": flat(2),
    "Кросівки для бігу": flat(2),
    # Slow movers
    "Настільна лампа": flat(1.2),
    "Сонцезахисні окуляри Solvira Classic": flat(0.8),
    "Ноутбук Orvelin Air 14": flat(0.6),
    "Ноутбук Zelora Book 15": flat(0.4),
    "Ноутбук Kryden Force 16": flat(0.25),
    # Never sold
    "Сонцезахисні окуляри Ombrelis Pilot": flat(0),
}

# Extras: expected events per day over the whole store
PACKS_PER_DAY = 0.15
ADS_PER_DAY = 0.4
THEME_BUYERS = 3

WARNING = f"""
  This script adds {HISTORY_DAYS} days of DEMO sales history to the database:
    {{url}}

  audit_logs is append-only: the entries written here can NEVER be deleted.
  Run it only on a separate demo database, never on one with real data.
"""


@dataclass
class Buyer:
    name: str
    joined_at: datetime
    user: User | None = None
    balance: Decimal = STARTING_BALANCE
    saved: Decimal = Decimal("0")
    themes: list[str] = field(default_factory=list)

    @property
    def email(self) -> str:
        return f"{self.name}@{EMAIL_DOMAIN}"


@dataclass
class Event:
    at: datetime
    kind: str  # order | pack | ad | theme
    buyer: Buyer
    # order: [(product, quantity)]
    lines: list[tuple[Product, int]] = field(default_factory=list)


# Knuth's Poisson sampler (fine for the small rates used here)
def poisson(rng: random.Random, lam: float) -> int:
    limit = math.exp(-lam)
    k, p = 0, 1.0
    while True:
        p *= rng.random()
        if p <= limit:
            return k
        k += 1


# A moment of the day, mostly between 9:00 and 23:00 UTC
def time_of_day(rng: random.Random, day_start: datetime) -> datetime:
    hour = rng.choices(range(24), weights=[1] * 8 + [3] * 2 + [5] * 9 + [7] * 4 + [2])[0]
    return day_start + timedelta(hours=hour, minutes=rng.randrange(60), seconds=rng.randrange(60))


def pick_lines(
    rng: random.Random, products: list[Product], weights: list[float]
) -> list[tuple[Product, int]]:
    count = rng.choices((1, 2, 3), weights=(70, 25, 5))[0]
    pool = [(p, w) for p, w in zip(products, weights) if w > 0]
    lines = []
    for _ in range(min(count, len(pool))):
        index = rng.choices(range(len(pool)), weights=[w for _, w in pool])[0]
        product, _ = pool.pop(index)
        quantity = 1
        if product.price <= MULTI_UNIT_MAX_PRICE:
            quantity = rng.choices((1, 2, 3), weights=(85, 12, 3))[0]
        lines.append((product, quantity))
    return lines


# Every order and Extras event, oldest first. Pure: reads nothing from the DB.
def build_events(
    products: dict[str, Product], buyers: list[Buyer], now: datetime, rng: random.Random
) -> list[Event]:
    titles = list(PROFILES)
    ordered = [products[title] for title in titles]
    today = now.replace(hour=0, minute=0, second=0, microsecond=0)
    # Orders of today only up to 3 hours ago, so all of them are already delivered
    latest = now - timedelta(hours=3)

    events: list[Event] = []
    for days_ago in range(HISTORY_DAYS - 1, -1, -1):
        day_start = today - timedelta(days=days_ago)
        x = (HISTORY_DAYS - 1 - days_ago) / (HISTORY_DAYS - 1)
        weights = [max(PROFILES[title](x), 0.0) for title in titles]
        lam = ORDERS_PER_DAY * WEEKDAY_FACTORS[day_start.weekday()]

        def joined(at: datetime) -> list[Buyer]:
            return [b for b in buyers if b.joined_at < at]

        for _ in range(poisson(rng, lam)):
            at = time_of_day(rng, day_start)
            candidates = joined(at)
            if at > latest or not candidates:
                continue
            events.append(Event(at, "order", rng.choice(candidates), pick_lines(rng, ordered, weights)))

        for kind, rate in (("pack", PACKS_PER_DAY), ("ad", ADS_PER_DAY)):
            for _ in range(poisson(rng, rate)):
                at = time_of_day(rng, day_start)
                candidates = joined(at)
                # Ads stay out of the last day: the real 24 h ad limit counts from now
                if candidates and at < now - timedelta(days=1):
                    events.append(Event(at, kind, rng.choice(candidates)))

    for buyer in rng.sample(buyers[:6], THEME_BUYERS):
        at = buyer.joined_at + timedelta(days=rng.randrange(5, 30), hours=rng.randrange(9, 22))
        events.append(Event(at, "theme", buyer))

    events.sort(key=lambda event: event.at)
    return events


def order_total(lines: list[tuple[Product, int]]) -> Decimal:
    return sum((p.price * q for p, q in lines), Decimal("0")).quantize(Decimal("0.01"))


def _amount(value: Decimal) -> str:
    return str(value.quantize(Decimal("0.01")))


def _tracking_number(rng: random.Random, used: set[str]) -> str:
    alphabet = string.ascii_uppercase + string.digits
    while True:
        number = "DS-" + "".join(rng.choice(alphabet) for _ in range(10))
        if number not in used:
            used.add(number)
            return number


class Writer:
    """Applies the events in time order: rows, balance changes and audit entries."""

    def __init__(self, session, rng: random.Random, now: datetime):
        self.session = session
        self.rng = rng
        self.now = now
        self.used_numbers = set(session.scalars(select(Order.tracking_number)))
        self.stats = {"orders": 0, "units": 0, "revenue": Decimal("0"), "resets": 0,
                      "packs": 0, "ads": 0, "themes": 0, "skipped": 0}

    def audit(self, buyer: Buyer, action: str, at: datetime, details: dict,
              entity_type: str = "user", entity_id=None) -> None:
        # INSERT only: audit_logs never sees an UPDATE or DELETE
        self.session.add(
            AuditLog(
                actor_user_id=buyer.user.id,
                actor_email=buyer.email,
                action=action,
                entity_type=entity_type,
                entity_id=str(entity_id or buyer.user.id),
                details=details,
                request_id=REQUEST_ID,
                created_at=at,
            )
        )

    def reset_balance(self, buyer: Buyer, at: datetime) -> None:
        self.audit(buyer, "BALANCE_RESET", at, {
            "old_balance": float(buyer.balance),
            "new_balance": float(STARTING_BALANCE),
        })
        buyer.balance = STARTING_BALANCE
        self.stats["resets"] += 1

    def order(self, event: Event) -> None:
        buyer, lines = event.buyer, event.lines
        total = order_total(lines)
        if not lines or total > STARTING_BALANCE:
            self.stats["skipped"] += 1
            return
        if buyer.balance < total:
            self.reset_balance(buyer, max(event.at - timedelta(minutes=2), buyer.joined_at))
        city, postal_code, country = self.rng.choice(CITIES)
        tracking_number = _tracking_number(self.rng, self.used_numbers)
        order = Order(
            user_id=buyer.user.id,
            tracking_number=tracking_number,
            idempotency_key=f"demo-{uuid.uuid4().hex}",
            total_price=total,
            status=tracking_service.compute_status(event.at, self.now),
            shipping_address={
                "full_name": buyer.name.replace(DEMO_PREFIX, "Demo ").title(),
                "line1": f"{self.rng.randrange(1, 120)} Demo Street",
                "city": city,
                "postal_code": postal_code,
                "country": country,
            },
            created_at=event.at,
        )
        order.items = [
            OrderItem(product_id=p.id, quantity=q, price_at_purchase=p.price) for p, q in lines
        ]
        self.session.add(order)
        self.session.flush()
        buyer.balance -= total
        buyer.saved += total
        units = sum(q for _, q in lines)
        self.audit(buyer, "ORDER_CREATED", event.at, {
            "tracking_number": tracking_number,
            "total_price": float(total),
            "items_count": units,
        }, entity_type="order", entity_id=order.id)
        self.stats["orders"] += 1
        self.stats["units"] += units
        self.stats["revenue"] += total

    def pack(self, event: Event) -> None:
        buyer = event.buyer
        buyer.balance += PAID_PACK.dp_amount
        key = uuid.uuid4().hex
        self.audit(buyer, "DP_PACK_PURCHASED", event.at, {
            "pack_id": PAID_PACK.id,
            "dp_amount": _amount(PAID_PACK.dp_amount),
            "price_eur": _amount(PAID_PACK.price_eur),
            "currency": "EUR",
            "payment_provider": "simulated",
            "payment_id": f"sim_demo_{key[:16]}",
            "idempotency_key": key,
            "new_balance": _amount(buyer.balance),
        })
        self.stats["packs"] += 1

    def ad(self, event: Event) -> None:
        buyer = event.buyer
        buyer.balance += AD_PACK.dp_amount
        self.audit(buyer, "AD_REWARD_GRANTED", event.at, {
            "pack_id": AD_PACK.id,
            "dp_amount": _amount(AD_PACK.dp_amount),
            "jti": uuid.uuid4().hex,
            "watched_seconds": round(self.rng.uniform(5.2, 9.0), 1),
            "new_balance": _amount(buyer.balance),
        })
        self.stats["ads"] += 1

    def theme(self, event: Event) -> None:
        buyer = event.buyer
        theme = THEMES["winter"]
        if theme.id in buyer.themes or buyer.balance < theme.price_dp:
            self.stats["skipped"] += 1
            return
        buyer.balance -= theme.price_dp
        buyer.themes.append(theme.id)
        self.audit(buyer, "THEME_PURCHASED", event.at, {
            "theme": theme.id,
            "price_dp": _amount(theme.price_dp),
            "idempotency_key": uuid.uuid4().hex,
            "new_balance": _amount(buyer.balance),
        })
        self.stats["themes"] += 1

    def apply(self, event: Event) -> None:
        getattr(self, event.kind)(event)
        # Safety net: the users table has CHECK (virtual_balance >= 0) as well
        assert event.buyer.balance >= 0, "a demo balance went below zero"


# Re-run guard: any demo_*@example.com account means the history is already there
def demo_users_exist(session) -> bool:
    pattern = DEMO_PREFIX.replace("_", r"\_") + "%@" + EMAIL_DOMAIN
    return bool(session.scalar(select(exists().where(User.email.like(pattern, escape="\\")))))


# Seeded products by base title; with duplicate titles the oldest row (the seeded
# one) wins, because the rows come newest first
def load_products(session) -> dict[str, Product]:
    found = {
        p.title: p
        for p in session.scalars(
            select(Product).where(Product.title.in_(list(PROFILES))).order_by(Product.created_at.desc())
        )
    }
    missing = [title for title in PROFILES if title not in found]
    if missing:
        raise SystemExit(
            f"Seeded products are missing ({len(missing)}); run `python seed.py` first."
        )
    return found


# Writes the whole history in one transaction; returns the statistics
def seed_history(session, now: datetime | None = None, rng_seed: int = RNG_SEED) -> dict:
    now = now or datetime.now(timezone.utc)
    rng = random.Random(rng_seed)
    if demo_users_exist(session):
        raise SystemExit("Demo history is already there (demo_* users exist); nothing done.")
    products = load_products(session)

    # The catalog should look older than its sales history
    oldest = now - timedelta(days=HISTORY_DAYS + 10)
    for product in products.values():
        if product.created_at > oldest:
            product.created_at = oldest
            product.updated_at = oldest

    buyers = []
    for name, days_ago in DEMO_BUYERS:
        joined_at = now - timedelta(days=days_ago, hours=rng.randrange(1, 20))
        buyer = Buyer(name=name, joined_at=joined_at)
        buyer.user = User(
            email=buyer.email,
            # Unknown random password: demo buyers are not meant to sign in
            password_hash=hash_password(secrets.token_urlsafe(24)),
            role="client",
            created_at=joined_at,
            updated_at=joined_at,
        )
        session.add(buyer.user)
        buyers.append(buyer)
    session.flush()

    writer = Writer(session, rng, now)
    for event in build_events(products, buyers, now, rng):
        writer.apply(event)

    for buyer in buyers:
        buyer.user.virtual_balance = buyer.balance
        buyer.user.total_saved_amount = buyer.saved
        buyer.user.owned_themes = list(buyer.themes)
    session.flush()
    return {**writer.stats, "buyers": len(buyers)}


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Add 90 days of demo sales history.")
    parser.add_argument(
        "--confirm",
        action="store_true",
        help="required: confirms that this is a separate demo database",
    )
    args = parser.parse_args(argv)

    print(WARNING.format(url=engine.url.render_as_string(hide_password=True)))
    if not args.confirm:
        print("  Nothing done. Run again with --confirm to write the demo history.")
        return 2

    session = SessionLocal()
    try:
        stats = seed_history(session)
        session.commit()
    except SystemExit as exc:
        session.rollback()
        print(f"  {exc}")
        return 1
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()

    print(
        f"  Done: {stats['buyers']} demo buyers, {stats['orders']} orders, "
        f"{stats['units']} units, {stats['revenue']} DP; "
        f"{stats['resets']} balance resets, {stats['packs']} DP packs, "
        f"{stats['ads']} ad rewards, {stats['themes']} themes."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
