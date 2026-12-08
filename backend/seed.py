from decimal import Decimal

from sqlalchemy import select

import seed_catalog_data as catalog
import seed_catalog_data_2 as catalog2
from app.database import SessionLocal
from app.models import Category, Product

# The original 4 categories and 14 products live here unchanged; the rest of the
# catalog is in seed_catalog_data.py (4 more categories, 86 more products) and
# seed_catalog_data_2.py (2 more categories, 60 more products).

# (slug, name translations); the Ukrainian name is stored as the base name
CORE_CATEGORIES = [
    ("electronics", {"en": "Electronics", "pl": "Elektronika", "uk": "Електроніка"}),
    ("accessories", {"en": "Accessories", "pl": "Akcesoria", "uk": "Аксесуари"}),
    ("clothing", {"en": "Clothing", "pl": "Odzież", "uk": "Одяг"}),
    ("home", {"en": "Home", "pl": "Dom", "uk": "Дім"}),
]

# (category slug, title translations, description translations, price, image_url,
# seller, specs); the Ukrainian title and description are stored as the base texts.
# Sellers are made up. Specs: code -> text or {"en", "pl", "uk"}; the frontend
# translates the codes.
CORE_PRODUCTS = [
    (
        "electronics",
        {"en": "Wireless headphones", "pl": "Słuchawki bezprzewodowe", "uk": "Бездротові навушники"},
        {"en": "Noise cancelling, 30 hours of battery life", "pl": "Redukcja szumów, 30 godzin pracy", "uk": "Шумозаглушення, 30 годин роботи"},
        Decimal("4500.00"),
        None,
        "TechHub",
        {
            "battery_hours": "30",
            "bluetooth": "5.3",
            "noise_cancelling": {"en": "Active", "pl": "Aktywna", "uk": "Активне"},
            "weight_g": "250",
        },
    ),
    (
        "electronics",
        {"en": "Mechanical keyboard", "pl": "Klawiatura mechaniczna", "uk": "Механічна клавіатура"},
        {"en": "RGB backlight, red switches", "pl": "Podświetlenie RGB, czerwone przełączniki", "uk": "RGB-підсвітка, червоні перемикачі"},
        Decimal("3200.00"),
        None,
        "TechHub",
        {
            "switches": {"en": "Red, linear", "pl": "Czerwone, liniowe", "uk": "Червоні, лінійні"},
            "backlight": "RGB",
            "connection": "USB-C",
            "key_count": "104",
        },
    ),
    (
        "accessories",
        {"en": "Laptop backpack", "pl": "Plecak na laptopa", "uk": "Рюкзак для ноутбука"},
        {"en": "Water-resistant, 25 litres", "pl": "Wodoodporny, 25 litrów", "uk": "Водостійкий, 25 літрів"},
        Decimal("1800.00"),
        None,
        "StyleLab",
        {
            "volume_l": "25",
            "laptop_size": "15.6\"",
            "material": {"en": "Polyester", "pl": "Poliester", "uk": "Поліестер"},
            "water_resistant": {"en": "Yes", "pl": "Tak", "uk": "Так"},
        },
    ),
    (
        "electronics",
        {"en": "Smartwatch", "pl": "Smartwatch", "uk": "Смарт-годинник"},
        {"en": "Heart rate monitor and GPS", "pl": "Pulsometr i GPS", "uk": "Пульсометр і GPS"},
        Decimal("6900.00"),
        None,
        "SportZone",
        {
            "screen": "1.4\"",
            "battery_days": "7",
            "gps": {"en": "Yes", "pl": "Tak", "uk": "Так"},
            "heart_rate": {"en": "Yes", "pl": "Tak", "uk": "Так"},
            "water_resistance": "5 ATM",
        },
    ),
    (
        "clothing",
        {"en": "Running shoes", "pl": "Buty do biegania", "uk": "Кросівки для бігу"},
        {"en": "Light cushioning", "pl": "Lekka amortyzacja", "uk": "Легка амортизація"},
        Decimal("3900.00"),
        None,
        "SportZone",
        {
            "upper_material": {"en": "Mesh", "pl": "Siateczka", "uk": "Сітка"},
            "cushioning": {"en": "Light", "pl": "Lekka", "uk": "Легка"},
            "drop_mm": "8",
            "weight_g": "260",
        },
    ),
    (
        "home",
        {"en": "Desk lamp", "pl": "Lampa biurkowa", "uk": "Настільна лампа"},
        {"en": "Adjustable brightness", "pl": "Regulowana jasność", "uk": "Регульована яскравість"},
        Decimal("900.00"),
        None,
        "HomeNest",
        {
            "power_w": "9",
            "brightness_lm": "600",
            "color_temp_k": "3000-5000",
            "material": {"en": "Aluminium", "pl": "Aluminium", "uk": "Алюміній"},
        },
    ),
    (
        "home",
        {"en": "Thermal mug", "pl": "Kubek termiczny", "uk": "Термокружка"},
        {"en": "Keeps drinks hot for 8 hours", "pl": "Utrzymuje ciepło przez 8 godzin", "uk": "Тримає тепло 8 годин"},
        Decimal("450.00"),
        None,
        "HomeNest",
        {
            "volume_ml": "450",
            "heat_hours": "8",
            "material": {"en": "Stainless steel", "pl": "Stal nierdzewna", "uk": "Нержавна сталь"},
        },
    ),
    (
        "clothing",
        {"en": "Oversized hoodie", "pl": "Bluza oversize", "uk": "Худі оверсайз"},
        {"en": "100% cotton", "pl": "100% bawełna", "uk": "100% бавовна"},
        Decimal("2100.00"),
        None,
        "StyleLab",
        {
            "material": {"en": "Cotton", "pl": "Bawełna", "uk": "Бавовна"},
            "fit": {"en": "Oversized", "pl": "Oversize", "uk": "Оверсайз"},
            "fabric_weight_gsm": "320",
        },
    ),
    # Laptops: the same spec codes on purpose, so they can be compared side by side
    (
        "electronics",
        {"en": "Orvelin Air 14 laptop", "pl": "Laptop Orvelin Air 14", "uk": "Ноутбук Orvelin Air 14"},
        {"en": "Light everyday laptop for study and work", "pl": "Lekki laptop na co dzień, do nauki i pracy", "uk": "Легкий ноутбук на щодень для навчання та роботи"},
        Decimal("18900.00"),
        None,
        "HomeNest",
        {
            "screen": "14\"",
            "cpu": {"en": "6 cores, 3.0 GHz", "pl": "6 rdzeni, 3,0 GHz", "uk": "6 ядер, 3,0 ГГц"},
            "ram": "8 GB",
            "storage": "256 GB SSD",
            "battery_hours": "12",
            "weight_kg": "1.3",
        },
    ),
    (
        "electronics",
        {"en": "Zelora Book 15 laptop", "pl": "Laptop Zelora Book 15", "uk": "Ноутбук Zelora Book 15"},
        {"en": "Slim metal body and a sharp 15-inch screen", "pl": "Smukła metalowa obudowa i ostry ekran 15 cali", "uk": "Тонкий металевий корпус і чіткий 15-дюймовий екран"},
        Decimal("28500.00"),
        None,
        "StyleLab",
        {
            "screen": "15.6\"",
            "cpu": {"en": "8 cores, 3.4 GHz", "pl": "8 rdzeni, 3,4 GHz", "uk": "8 ядер, 3,4 ГГц"},
            "ram": "16 GB",
            "storage": "512 GB SSD",
            "battery_hours": "10",
            "weight_kg": "1.6",
        },
    ),
    (
        "electronics",
        {"en": "Kryden Force 16 laptop", "pl": "Laptop Kryden Force 16", "uk": "Ноутбук Kryden Force 16"},
        {"en": "Powerful laptop for games and video editing", "pl": "Wydajny laptop do gier i montażu wideo", "uk": "Потужний ноутбук для ігор і монтажу відео"},
        Decimal("44900.00"),
        None,
        "TechHub",
        {
            "screen": "16\"",
            "cpu": {"en": "12 cores, 4.2 GHz", "pl": "12 rdzeni, 4,2 GHz", "uk": "12 ядер, 4,2 ГГц"},
            "ram": "32 GB",
            "storage": "1 TB SSD",
            "battery_hours": "6",
            "weight_kg": "2.4",
        },
    ),
    # Sunglasses: also one common set of spec codes
    (
        "accessories",
        {"en": "Solvira Classic sunglasses", "pl": "Okulary przeciwsłoneczne Solvira Classic", "uk": "Сонцезахисні окуляри Solvira Classic"},
        {"en": "Timeless shape for every day", "pl": "Ponadczasowy kształt na co dzień", "uk": "Класична форма на щодень"},
        Decimal("890.00"),
        None,
        "StyleLab",
        {
            "lens": {"en": "Tinted, brown", "pl": "Przyciemniane, brązowe", "uk": "Тоновані, коричневі"},
            "uv_protection": "UV380",
            "frame_material": {"en": "Plastic", "pl": "Tworzywo sztuczne", "uk": "Пластик"},
            "weight_g": "32",
        },
    ),
    (
        "accessories",
        {"en": "Veltano Sport sunglasses", "pl": "Okulary przeciwsłoneczne Veltano Sport", "uk": "Сонцезахисні окуляри Veltano Sport"},
        {"en": "Secure fit for running and cycling", "pl": "Pewne dopasowanie do biegania i jazdy na rowerze", "uk": "Надійна посадка для бігу та велосипеда"},
        Decimal("1950.00"),
        None,
        "SportZone",
        {
            "lens": {"en": "Polarized, grey", "pl": "Polaryzacyjne, szare", "uk": "Поляризовані, сірі"},
            "uv_protection": "UV400",
            "frame_material": {"en": "Flexible nylon", "pl": "Elastyczny nylon", "uk": "Гнучкий нейлон"},
            "weight_g": "24",
        },
    ),
    (
        "accessories",
        {"en": "Ombrelis Pilot sunglasses", "pl": "Okulary przeciwsłoneczne Ombrelis Pilot", "uk": "Сонцезахисні окуляри Ombrelis Pilot"},
        {"en": "Light metal frame and mirrored lenses", "pl": "Lekka metalowa oprawka i lustrzane soczewki", "uk": "Легка металева оправа та дзеркальні лінзи"},
        Decimal("3400.00"),
        None,
        "StyleLab",
        {
            "lens": {"en": "Polarized, mirrored", "pl": "Polaryzacyjne, lustrzane", "uk": "Поляризовані, дзеркальні"},
            "uv_protection": "UV400",
            "frame_material": {"en": "Titanium", "pl": "Tytan", "uk": "Титан"},
            "weight_g": "19",
        },
    ),
]

BASE_LANG = catalog.BASE_LANG

# Products of the catalog extensions, in the order they were added
EXTRA_PRODUCTS = catalog.PRODUCTS + catalog2.PRODUCTS

# The whole seeded catalog: the original categories and products first. New
# products are only ever appended, so the demo history keeps its earlier shape.
CATEGORIES = CORE_CATEGORIES + catalog.CATEGORIES + catalog2.CATEGORIES
PRODUCTS = CORE_PRODUCTS + [
    (p.category, p.titles, p.descriptions, p.price, None, p.seller, p.specs)
    for p in EXTRA_PRODUCTS
]
# Every seller of the seeded products
SELLERS = catalog2.SELLERS

# Purchase cost of each seeded product (by its base title), roughly 55-80 % of the
# price: cheap accessories and home goods have the widest margin, laptops the
# narrowest. Used by the admin analytics for profit and margin; never shown publicly.
COST_PRICES: dict[str, Decimal] = {
    "Бездротові навушники": Decimal("2925.00"),  # 65 % of 4500
    "Механічна клавіатура": Decimal("2240.00"),  # 70 % of 3200
    "Рюкзак для ноутбука": Decimal("1080.00"),  # 60 % of 1800
    "Смарт-годинник": Decimal("5175.00"),  # 75 % of 6900
    "Кросівки для бігу": Decimal("2535.00"),  # 65 % of 3900
    "Настільна лампа": Decimal("495.00"),  # 55 % of 900
    "Термокружка": Decimal("247.50"),  # 55 % of 450
    "Худі оверсайз": Decimal("1260.00"),  # 60 % of 2100
    "Ноутбук Orvelin Air 14": Decimal("15120.00"),  # 80 % of 18900
    "Ноутбук Zelora Book 15": Decimal("22230.00"),  # 78 % of 28500
    "Ноутбук Kryden Force 16": Decimal("35920.00"),  # 80 % of 44900
    "Сонцезахисні окуляри Solvira Classic": Decimal("498.40"),  # 56 % of 890
    "Сонцезахисні окуляри Veltano Sport": Decimal("1170.00"),  # 60 % of 1950
    "Сонцезахисні окуляри Ombrelis Pilot": Decimal("1972.00"),  # 58 % of 3400
    # The rest of the catalog: cost_pct of seed_catalog_data*.py
    **{p.base_title: p.cost_price for p in EXTRA_PRODUCTS},
}


# Adds missing categories and fills their empty translations. A category is matched
# by slug, then by its base name (the name is unique too, so a category an admin
# created under another slug is reused instead of failing on the unique name).
def _seed_categories(session) -> tuple[dict[str, Category], int, int]:
    existing = list(session.scalars(select(Category)))
    categories = {c.slug: c for c in existing}
    by_name = {c.name: c for c in existing}
    added = updated = 0
    for slug, names in CATEGORIES:
        category = categories.get(slug) or by_name.get(names[BASE_LANG])
        if category is not None:
            categories[slug] = category
        if category is None:
            categories[slug] = Category(
                name=names[BASE_LANG], slug=slug, name_i18n=names
            )
            session.add(categories[slug])
            added += 1
        elif not category.name_i18n:
            category.name_i18n = names
            updated += 1
    session.flush()  # отримуємо id категорій
    return categories, added, updated


# Adds missing products and fills empty columns of the existing ones (matched by the
# base title). Values that are already set, e.g. edited by an admin, are never changed.
def _seed_products(session, categories: dict[str, Category]) -> tuple[int, int]:
    existing: dict[str, Product] = {}
    for product in session.scalars(
        select(Product)
        .where(Product.title.in_([titles[BASE_LANG] for _, titles, *_ in PRODUCTS]))
        .order_by(Product.created_at, Product.id)
    ):
        # With duplicate titles the oldest row is the seeded one
        existing.setdefault(product.title, product)

    added = updated = 0
    for slug, titles, descriptions, price, image_url, seller, specs in PRODUCTS:
        product = existing.get(titles[BASE_LANG])
        if product is None:
            session.add(
                Product(
                    category_id=categories[slug].id,
                    title=titles[BASE_LANG],
                    description=descriptions[BASE_LANG],
                    title_i18n=titles,
                    description_i18n=descriptions,
                    price=price,
                    image_url=image_url,
                    seller=seller,
                    specs=specs,
                    cost_price=COST_PRICES.get(titles[BASE_LANG]),
                )
            )
            added += 1
            continue
        for field, value in (
            ("title_i18n", titles),
            ("description_i18n", descriptions),
            ("seller", seller),
            ("specs", specs),
        ):
            if not getattr(product, field):
                setattr(product, field, value)
                updated += 1
        # 0 is a valid cost, so only NULL counts as missing
        cost = COST_PRICES.get(titles[BASE_LANG])
        if product.cost_price is None and cost is not None:
            product.cost_price = cost
            updated += 1
    return added, updated


# Safe to run repeatedly: only adds what is missing
def main() -> None:
    session = SessionLocal()
    try:
        categories, categories_added, categories_updated = _seed_categories(session)
        products_added, products_updated = _seed_products(session, categories)
        session.commit()
        print(
            f"Додано {categories_added} категорій і {products_added} товарів; "
            f"заповнено порожніх полів: {categories_updated + products_updated}"
        )
    finally:
        session.close()


if __name__ == "__main__":
    main()
