"""The seeded catalog (seed.py + seed_catalog_data*.py): size, translations, specs,
prices, comparison groups and idempotency of the seed."""

from collections import Counter
from decimal import Decimal

import pytest
from sqlalchemy import func, select

import seed
import seed_catalog_data_2
from app.models import Category, Product
from app.services.spec_labels import SPEC_LABELS

LANGS = ("en", "pl", "uk")
KNOWN_CODES = set(SPEC_LABELS["en"])


def seeded_rows(db_session) -> dict[str, Product]:
    titles = [titles[seed.BASE_LANG] for _, titles, *_ in seed.PRODUCTS]
    rows = db_session.scalars(select(Product).where(Product.title.in_(titles))).all()
    found = {}
    # With duplicate titles the oldest row is the seeded one
    for product in sorted(rows, key=lambda p: p.created_at, reverse=True):
        found[product.title] = product
    return found


def snapshot(db_session) -> list[tuple]:
    db_session.expire_all()
    return [
        (
            str(p.id), p.title, p.description, p.title_i18n, p.description_i18n, p.price,
            p.cost_price, p.seller, p.specs, p.category_id, p.is_active, p.updated_at,
        )
        for p in db_session.scalars(select(Product).order_by(Product.id))
    ]


def filled(texts) -> bool:
    return (
        isinstance(texts, dict)
        and set(texts) == set(LANGS)
        and all(isinstance(text, str) and text.strip() for text in texts.values())
    )


# --- The data ---


def test_catalog_has_10_categories_and_about_160_products():
    assert len(seed.CATEGORIES) == 10
    assert 150 <= len(seed.PRODUCTS) <= 170
    per_category = Counter(slug for slug, *_ in seed.PRODUCTS)
    assert set(per_category) == {slug for slug, _ in seed.CATEGORIES}
    assert all(8 <= count <= 20 for count in per_category.values()), per_category


def test_second_extension_adds_2_categories_and_about_60_products():
    assert [slug for slug, _ in seed_catalog_data_2.CATEGORIES] == ["kids-toys", "pets"]
    assert 55 <= len(seed_catalog_data_2.PRODUCTS) <= 65
    per_category = Counter(p.category for p in seed_catalog_data_2.PRODUCTS)
    for slug, _ in seed_catalog_data_2.CATEGORIES:
        assert 8 <= per_category.pop(slug) <= 10, slug
    assert all(3 <= count <= 5 for count in per_category.values()), per_category
    # Appended after the earlier products, so their demo history keeps its shape
    assert seed.PRODUCTS[-len(seed_catalog_data_2.PRODUCTS):][0][1] == seed_catalog_data_2.PRODUCTS[0].titles


def test_no_duplicate_slugs_names_or_titles():
    slugs = [slug for slug, _ in seed.CATEGORIES]
    assert len(slugs) == len(set(slugs))
    for lang in LANGS:
        names = [names[lang] for _, names in seed.CATEGORIES]
        assert len(names) == len(set(names)), lang
        titles = [titles[lang] for _, titles, *_ in seed.PRODUCTS]
        assert len(titles) == len(set(titles)), lang


def test_every_text_has_all_translations():
    for _, names in seed.CATEGORIES:
        assert filled(names), names
    for _, titles, descriptions, _, _, seller, specs in seed.PRODUCTS:
        assert filled(titles) and filled(descriptions), titles
        assert seller in seed.SELLERS, titles
        for value in specs.values():
            assert (isinstance(value, str) and value.strip()) or filled(value), titles


def test_specs_use_only_known_codes():
    for _, titles, *_, specs in seed.PRODUCTS:
        assert 3 <= len(specs) <= 6, titles
        assert set(specs) <= KNOWN_CODES, (titles["en"], set(specs) - KNOWN_CODES)


def test_prices_are_positive_and_costs_below_them():
    for _, titles, _, price, *_ in seed.PRODUCTS:
        cost = seed.COST_PRICES[titles[seed.BASE_LANG]]
        assert price > 0, titles
        assert 0 < cost < price, titles
    prices = [price for _, _, _, price, *_ in seed.PRODUCTS]
    # Most of them fit a 100 000 DP balance many times over
    assert sum(Decimal("300") <= p <= Decimal("15000") for p in prices) >= 0.8 * len(prices)
    assert max(prices) <= Decimal("60000")


def test_sellers_are_the_original_four_and_up_to_six_new():
    sellers = {seller for *_, seller, _ in seed.PRODUCTS}
    assert sellers == set(seed.SELLERS)
    assert {"TechHub", "StyleLab", "SportZone", "HomeNest"} <= sellers
    assert 8 <= len(sellers) <= 10


# Comparison groups: products of one kind from different sellers share their spec codes
@pytest.mark.parametrize(
    ("category", "word", "minimum"),
    [
        ("electronics", "ноутбук ", 4),
        ("electronics", "смарт-годинник", 4),
        ("electronics", "колонка", 3),
        ("phones-tablets", "смартфон ", 5),
        ("phones-tablets", "планшет ", 4),
        ("phones-tablets", "павербанк ", 4),
        ("accessories", "сонцезахисні окуляри ", 4),
        ("accessories", "рюкзак", 4),
        ("clothing", "кросівки ", 5),
        ("home", "кав", 4),
        ("kids-toys", "конструктор", 3),
        ("pets", "корм для котів", 3),
    ],
)
def test_comparison_groups_share_their_spec_codes(category, word, minimum):
    group = [
        (seller, price, specs)
        for slug, titles, _, price, _, seller, specs in seed.PRODUCTS
        if slug == category and word in titles["uk"].lower()
    ]
    assert len(group) >= minimum
    assert len({frozenset(specs) for _, _, specs in group}) == 1
    assert len({seller for seller, _, _ in group}) >= 2
    assert len({price for _, price, _ in group}) == len(group)


def test_headphones_and_board_games_share_their_spec_codes():
    for category, word in (("electronics", "навушники"), ("books-games", "настільна гра")):
        group = [
            specs
            for slug, titles, *_, specs in seed.PRODUCTS
            if slug == category and word in titles["uk"].lower()
        ]
        assert len(group) >= 3, word
        assert len({frozenset(specs) for specs in group}) == 1, word


# --- The seeded database ---


def test_database_has_every_seeded_category_and_product(db_session):
    categories = {c.slug: c for c in db_session.scalars(select(Category))}
    for slug, names in seed.CATEGORIES:
        assert categories[slug].name_i18n == names

    rows = seeded_rows(db_session)
    assert len(rows) == len(seed.PRODUCTS)
    for slug, titles, descriptions, price, _, seller, specs in seed.PRODUCTS:
        product = rows[titles["uk"]]
        assert product.category.slug == slug
        assert product.title_i18n == titles and product.description_i18n == descriptions
        assert product.seller == seller
        assert product.specs == specs
        assert product.cost_price == seed.COST_PRICES[titles["uk"]]
        assert set(product.specs) <= KNOWN_CODES
    new_titles = [p.base_title for p in seed.EXTRA_PRODUCTS]
    assert all(rows[title].image_url is None for title in new_titles)


def test_seed_twice_changes_nothing(db_session):
    seed.main()
    before = snapshot(db_session)
    categories = db_session.scalar(select(func.count()).select_from(Category))

    seed.main()

    assert snapshot(db_session) == before
    assert db_session.scalar(select(func.count()).select_from(Category)) == categories


def test_seed_keeps_admin_changes_of_new_products(db_session):
    title = seed_catalog_data_2.PRODUCTS[0].base_title
    product = seeded_rows(db_session)[title]
    original = product.price, product.cost_price, product.specs
    product.price = Decimal("12345.00")
    product.cost_price = None  # NULL is "unknown": the seed fills it in again
    product.specs = {"screen": "Edited by admin"}
    db_session.commit()
    try:
        seed.main()
        db_session.expire_all()
        assert product.price == Decimal("12345.00")
        assert product.specs == {"screen": "Edited by admin"}
        assert product.cost_price == original[1]
    finally:
        product.price, product.cost_price, product.specs = original
        db_session.commit()
