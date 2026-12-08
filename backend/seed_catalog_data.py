"""Catalog data added on top of the original 14 seed products (see seed.py).

Everything here is made up: brands, models, authors, book and game titles and the
sellers. seed.py adds what is missing (categories by slug, products by their base
title) and never changes rows that already exist.

Layout of a product: category slug, title and description translations, price in
DP, purchase cost in percent of the price, seller, specs. The Ukrainian title is
the base title (the idempotency key of the seed). Spec codes are the ones of
app/services/spec_labels.py; a text value is {"en", "pl", "uk"}, a number or a
code that reads the same everywhere (e.g. "USB-C") is a plain string.

Comparison groups share one set of spec codes on purpose: laptops, headphones,
smartwatches, smartphones, tablets, sunglasses and running shoes (together with
the original products of the same kind).

Purchase costs are mostly 55-80 % of the price. A few are deliberately outside
that range for the sales analytics demo: low margin (power bank, flagship phones)
and high margin (perfume, candle, phone case, hand cream, planner, resistance
bands).
"""

from decimal import ROUND_HALF_UP, Decimal
from typing import NamedTuple

BASE_LANG = "uk"


class CatalogProduct(NamedTuple):
    category: str
    titles: dict[str, str]
    descriptions: dict[str, str]
    price: Decimal
    cost_pct: int
    seller: str
    specs: dict

    @property
    def base_title(self) -> str:
        return self.titles[BASE_LANG]

    @property
    def cost_price(self) -> Decimal:
        cost = self.price * self.cost_pct / 100
        return cost.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def L(en: str, pl: str, uk: str) -> dict[str, str]:
    """Translations of one text."""
    return {"en": en, "pl": pl, "uk": uk}


def P(category, titles, descriptions, price, cost_pct, seller, specs) -> CatalogProduct:
    return CatalogProduct(category, titles, descriptions, Decimal(price), cost_pct, seller, specs)


# Spec values used by many products
YES = L("Yes", "Tak", "Так")
NO = L("No", "Nie", "Ні")
STEEL = L("Stainless steel", "Stal nierdzewna", "Нержавна сталь")
NYLON = L("Nylon", "Nylon", "Нейлон")
REGULAR = L("Regular", "Regularny", "Прямий")
WINTER = L("Winter", "Zima", "Зима")
HARDCOVER = L("Hardcover", "Twarda", "Тверда")
PAPERBACK = L("Paperback", "Miękka", "М'яка")
UKRAINIAN = L("Ukrainian", "ukraiński", "українська")
GAME_LANGUAGES = L(
    "Ukrainian, Polish, English", "ukraiński, polski, angielski", "українська, польська, англійська"
)
ALL_SKIN = L("All types", "Każdy rodzaj", "Усі типи")
DRY_SKIN = L("Dry", "Sucha", "Суха")


def cores(count: int, ghz: str) -> dict[str, str]:
    """Processor spec: "8 cores, 2.6 GHz" with the decimal separator of each language."""
    comma = ghz.replace(".", ",")
    return L(f"{count} cores, {ghz} GHz", f"{count} rdzeni, {comma} GHz", f"{count} ядер, {comma} ГГц")


# (slug, name translations); the Ukrainian name is stored as the base name
CATEGORIES = [
    ("phones-tablets", L("Phones & Tablets", "Smartfony i tablety", "Смартфони й планшети")),
    ("sport-outdoor", L("Sports & Outdoors", "Sport i rekreacja", "Спорт і відпочинок")),
    ("beauty-health", L("Beauty & Health", "Uroda i zdrowie", "Краса й здоров'я")),
    ("books-games", L("Books & Games", "Książki i gry", "Книги й ігри")),
]

# Sellers of the new products: the 4 original ones plus 4 new
SELLERS = [
    "TechHub",
    "StyleLab",
    "SportZone",
    "HomeNest",
    "PixelPort",
    "Northtrail",
    "Glowberry",
    "PageTurn",
]

PRODUCTS: list[CatalogProduct] = [
    # --- Electronics ---
    # Laptops (same codes as the original three)
    P(
        "electronics",
        L("Talvo Pro 13 laptop", "Laptop Talvo Pro 13", "Ноутбук Talvo Pro 13"),
        L(
            "Bright 13-inch screen and a long battery life for work on the go",
            "Jasny ekran 13 cali i długa praca na baterii, idealny do pracy w podróży",
            "Яскравий 13-дюймовий екран і тривала робота від батареї для роботи в дорозі",
        ),
        "32900", 76, "PixelPort",
        {
            "screen": "13.3\"",
            "cpu": cores(10, "3.8"),
            "ram": "16 GB",
            "storage": "1 TB SSD",
            "battery_hours": "15",
            "weight_kg": "1.2",
        },
    ),
    # Headphones (same codes as "Бездротові навушники")
    P(
        "electronics",
        L("Auvren Studio headphones", "Słuchawki Auvren Studio", "Навушники Auvren Studio"),
        L(
            "Full-size headphones with deep bass and soft ear cushions",
            "Pełnowymiarowe słuchawki z głębokim basem i miękkimi nausznikami",
            "Повнорозмірні навушники з глибоким басом і м'якими амбушурами",
        ),
        "7900", 70, "TechHub",
        {
            "battery_hours": "40",
            "bluetooth": "5.3",
            "noise_cancelling": L("Active", "Aktywna", "Активне"),
            "weight_g": "280",
        },
    ),
    P(
        "electronics",
        L("Pellan Buds earbuds", "Słuchawki douszne Pellan Buds", "Навушники-вкладиші Pellan Buds"),
        L(
            "Compact earbuds in a pocket-sized charging case",
            "Kompaktowe słuchawki w kieszonkowym etui ładującym",
            "Компактні вкладиші в кишеньковому зарядному кейсі",
        ),
        "2490", 64, "PixelPort",
        {
            "battery_hours": "6",
            "bluetooth": "5.2",
            "noise_cancelling": L("Passive", "Pasywna", "Пасивне"),
            "weight_g": "46",
        },
    ),
    P(
        "electronics",
        L("Myrrin Sport headphones", "Słuchawki Myrrin Sport", "Навушники Myrrin Sport"),
        L(
            "Sweat-resistant ear-hook headphones for running and the gym",
            "Odporne na pot słuchawki z zaczepami, do biegania i na siłownię",
            "Вологостійкі навушники з дужками за вухами для бігу та спортзалу",
        ),
        "1690", 66, "SportZone",
        {
            "battery_hours": "12",
            "bluetooth": "5.0",
            "noise_cancelling": L("None", "Brak", "Немає"),
            "weight_g": "28",
        },
    ),
    # Smartwatches (same codes as "Смарт-годинник")
    P(
        "electronics",
        L("Halvo Pace smartwatch", "Smartwatch Halvo Pace", "Смарт-годинник Halvo Pace"),
        L(
            "Light watch for runners with accurate GPS",
            "Lekki zegarek dla biegaczy z dokładnym GPS",
            "Легкий годинник для бігунів із точним GPS",
        ),
        "9900", 74, "SportZone",
        {
            "screen": "1.3\"",
            "battery_days": "14",
            "gps": YES,
            "heart_rate": YES,
            "water_resistance": "10 ATM",
        },
    ),
    P(
        "electronics",
        L("Dovra Fit smartwatch", "Smartwatch Dovra Fit", "Смарт-годинник Dovra Fit"),
        L(
            "Everyday fitness watch with sleep tracking",
            "Codzienny zegarek fitness z monitorowaniem snu",
            "Фітнес-годинник на щодень із відстеженням сну",
        ),
        "3490", 68, "PixelPort",
        {
            "screen": "1.6\"",
            "battery_days": "10",
            "gps": NO,
            "heart_rate": YES,
            "water_resistance": "5 ATM",
        },
    ),
    P(
        "electronics",
        L("Kestro Trail smartwatch", "Smartwatch Kestro Trail", "Смарт-годинник Kestro Trail"),
        L(
            "Rugged outdoor watch with maps and a compass",
            "Wytrzymały zegarek outdoorowy z mapami i kompasem",
            "Міцний туристичний годинник з картами та компасом",
        ),
        "15900", 77, "Northtrail",
        {
            "screen": "1.4\"",
            "battery_days": "21",
            "gps": YES,
            "heart_rate": YES,
            "water_resistance": "10 ATM",
        },
    ),
    # --- Accessories ---
    # Sunglasses (same codes as the original three)
    P(
        "accessories",
        L("Rivka Cat Eye sunglasses", "Okulary przeciwsłoneczne Rivka Cat Eye", "Сонцезахисні окуляри Rivka Cat Eye"),
        L(
            "Bold cat-eye frame with gradient lenses",
            "Wyrazista oprawka „kocie oko” i soczewki gradientowe",
            "Виразна оправа «котяче око» і градієнтні лінзи",
        ),
        "1490", 57, "Glowberry",
        {
            "lens": L("Gradient, grey", "Gradientowe, szare", "Градієнтні, сірі"),
            "uv_protection": "UV400",
            "frame_material": L("Acetate", "Octan", "Ацетат"),
            "weight_g": "27",
        },
    ),
    P(
        "accessories",
        L("Ellmar leather wallet", "Skórzany portfel Ellmar", "Шкіряний гаманець Ellmar"),
        L(
            "Slim wallet with RFID protection for eight cards",
            "Smukły portfel z ochroną RFID na osiem kart",
            "Тонкий гаманець із захистом RFID на вісім карток",
        ),
        "1290", 62, "StyleLab",
        {
            "material": L("Genuine leather", "Skóra naturalna", "Натуральна шкіра"),
            "dimensions_cm": "11 × 9",
            "weight_g": "70",
        },
    ),
    P(
        "accessories",
        L("Senvo Compact umbrella", "Parasol Senvo Compact", "Парасолька Senvo Compact"),
        L(
            "Automatic folding umbrella that stands up to strong wind",
            "Automatyczny składany parasol odporny na silny wiatr",
            "Автоматична складана парасолька, що витримує сильний вітер",
        ),
        "690", 58, "HomeNest",
        {
            "diameter_cm": "98",
            "weight_g": "340",
            "material": L("Pongee, fibreglass frame", "Pongee, stelaż z włókna szklanego", "Понжі, каркас зі скловолокна"),
        },
    ),
    P(
        "accessories",
        L("Nordelle tote bag", "Torba shopper Nordelle", "Сумка-шопер Nordelle"),
        L(
            "Roomy canvas tote with an inner zip pocket",
            "Pojemna płócienna torba z wewnętrzną kieszenią na zamek",
            "Містка полотняна сумка з внутрішньою кишенею на блискавці",
        ),
        "590", 56, "StyleLab",
        {
            "material": L("Cotton canvas", "Płótno bawełniane", "Бавовняне полотно"),
            "volume_l": "18",
            "dimensions_cm": "40 × 38 × 12",
        },
    ),
    P(
        "accessories",
        L("Ostrel Classic wristwatch", "Zegarek Ostrel Classic", "Наручний годинник Ostrel Classic"),
        L(
            "Minimalist quartz watch on a steel bracelet",
            "Minimalistyczny zegarek kwarcowy na stalowej bransolecie",
            "Мінімалістичний кварцовий годинник на сталевому браслеті",
        ),
        "4900", 63, "StyleLab",
        {
            "diameter_cm": "4",
            "water_resistance": "5 ATM",
            "material": STEEL,
            "weight_g": "95",
        },
    ),
    P(
        "accessories",
        L("Halvren leather belt", "Skórzany pasek Halvren", "Шкіряний ремінь Halvren"),
        L(
            "Classic belt with a brushed metal buckle",
            "Klasyczny pasek z matową metalową klamrą",
            "Класичний ремінь із матовою металевою пряжкою",
        ),
        "990", 60, "StyleLab",
        {
            "material": L("Genuine leather", "Skóra naturalna", "Натуральна шкіра"),
            "sizes": L("90, 100, 110 cm", "90, 100, 110 cm", "90, 100, 110 см"),
            "weight_g": "140",
        },
    ),
    P(
        "accessories",
        L("Kalvra 15 laptop sleeve", "Etui na laptopa Kalvra 15", "Чохол для ноутбука Kalvra 15"),
        L(
            "Padded felt sleeve for laptops up to 15.6 inches",
            "Wyściełane filcowe etui na laptopy do 15,6 cala",
            "М'який фетровий чохол для ноутбуків до 15,6 дюйма",
        ),
        "790", 61, "TechHub",
        {
            "laptop_size": "15.6\"",
            "material": L("Felt", "Filc", "Фетр"),
            "water_resistant": NO,
        },
    ),
    P(
        "accessories",
        L("Taluma travel organiser", "Organizer podróżny Taluma", "Дорожній органайзер Taluma"),
        L(
            "Keeps cables, chargers and documents in order",
            "Utrzymuje porządek w kablach, ładowarkach i dokumentach",
            "Тримає в порядку кабелі, зарядки й документи",
        ),
        "650", 59, "PixelPort",
        {
            "material": NYLON,
            "dimensions_cm": "24 × 16 × 6",
            "water_resistant": YES,
        },
    ),
    # --- Clothing ---
    # Running shoes (same codes as "Кросівки для бігу")
    P(
        "clothing",
        L("Stridon Tempo running shoes", "Buty do biegania Stridon Tempo", "Кросівки Stridon Tempo"),
        L(
            "Responsive shoes for fast training runs",
            "Dynamiczne buty do szybkich treningów biegowych",
            "Пружні кросівки для швидких тренувань",
        ),
        "5400", 69, "SportZone",
        {
            "upper_material": L("Engineered mesh", "Siateczka techniczna", "Технічна сітка"),
            "cushioning": L("Medium", "Średnia", "Середня"),
            "drop_mm": "6",
            "weight_g": "235",
        },
    ),
    P(
        "clothing",
        L("Peakmar Trail running shoes", "Buty do biegania Peakmar Trail", "Кросівки Peakmar Trail"),
        L(
            "Grippy outsole for forest and mountain trails",
            "Przyczepna podeszwa na leśne i górskie szlaki",
            "Чіпка підошва для лісових і гірських стежок",
        ),
        "4700", 67, "Northtrail",
        {
            "upper_material": L("Mesh with protective overlays", "Siateczka ze wzmocnieniami", "Сітка із захисними накладками"),
            "cushioning": L("Medium", "Średnia", "Середня"),
            "drop_mm": "4",
            "weight_g": "290",
        },
    ),
    P(
        "clothing",
        L("Brisa Cloud running shoes", "Buty do biegania Brisa Cloud", "Кросівки Brisa Cloud"),
        L(
            "Maximum cushioning for long, easy runs",
            "Maksymalna amortyzacja na długie, spokojne wybiegania",
            "Максимальна амортизація для довгих спокійних пробіжок",
        ),
        "6900", 73, "StyleLab",
        {
            "upper_material": L("Knit", "Dzianina", "Трикотаж"),
            "cushioning": L("Maximum", "Maksymalna", "Максимальна"),
            "drop_mm": "10",
            "weight_g": "275",
        },
    ),
    P(
        "clothing",
        L("Nordelle winter parka", "Kurtka zimowa Nordelle Parka", "Зимова парка Nordelle"),
        L(
            "Warm hooded parka for frosts down to −20 °C",
            "Ciepła parka z kapturem na mrozy do −20 °C",
            "Тепла парка з капюшоном для морозів до −20 °C",
        ),
        "8900", 66, "StyleLab",
        {
            "material": L("Polyester, synthetic down", "Poliester, syntetyczny puch", "Поліестер, синтетичний пух"),
            "fit": REGULAR,
            "sizes": "XS–XXL",
            "season": WINTER,
        },
    ),
    P(
        "clothing",
        L("Halvren straight jeans", "Jeansy Halvren Straight", "Джинси Halvren Straight"),
        L(
            "Classic straight-leg jeans in dense denim",
            "Klasyczne proste jeansy z gęstego denimu",
            "Класичні прямі джинси з щільного деніму",
        ),
        "2300", 62, "StyleLab",
        {
            "material": L("Cotton denim, 2% elastane", "Denim bawełniany, 2% elastanu", "Бавовняний денім, 2% еластану"),
            "fit": L("Straight", "Prosty", "Прямий"),
            "sizes": "28–38",
        },
    ),
    P(
        "clothing",
        L("Kalmo basic T-shirt", "Koszulka basic Kalmo", "Базова футболка Kalmo"),
        L(
            "Soft organic cotton T-shirt for every day",
            "Miękka koszulka z bawełny organicznej na co dzień",
            "М'яка футболка з органічної бавовни на щодень",
        ),
        "450", 55, "StyleLab",
        {
            "material": L("Organic cotton", "Bawełna organiczna", "Органічна бавовна"),
            "fit": REGULAR,
            "fabric_weight_gsm": "180",
            "sizes": "XS–XXL",
        },
    ),
    P(
        "clothing",
        L("Nordelle New Year reindeer sweater", "Noworoczny sweter Nordelle z reniferami", "Новорічний светр Nordelle з оленями"),
        L(
            "Cosy knitted sweater with reindeer for the holidays",
            "Przytulny dzianinowy sweter z reniferami na święta",
            "Затишний в'язаний светр з оленями на свята",
        ),
        "1900", 58, "StyleLab",
        {
            "material": L("Wool blend", "Mieszanka wełny", "Вовняна суміш"),
            "fit": REGULAR,
            "sizes": "S–XL",
            "season": WINTER,
        },
    ),
    P(
        "clothing",
        L("Fennro knitted beanie", "Czapka z dzianiny Fennro", "В'язана шапка Fennro"),
        L(
            "Merino wool beanie with a fleece lining",
            "Czapka z wełny merino z polarową podszewką",
            "Шапка з вовни мериноса з флісовою підкладкою",
        ),
        "690", 57, "Northtrail",
        {
            "material": L("Merino wool, fleece", "Wełna merino, polar", "Вовна мериноса, фліс"),
            "sizes": L("One size", "Uniwersalny", "Універсальний"),
            "season": WINTER,
        },
    ),
    P(
        "clothing",
        L("Fennro wool socks, 3 pairs", "Wełniane skarpety Fennro, 3 pary", "Вовняні шкарпетки Fennro, 3 пари"),
        L(
            "Warm, breathable socks for cold days and hikes",
            "Ciepłe, oddychające skarpety na chłodne dni i wędrówki",
            "Теплі шкарпетки, що дихають, для холодних днів і походів",
        ),
        "520", 57, "Northtrail",
        {
            "material": L("Wool, polyamide", "Wełna, poliamid", "Вовна, поліамід"),
            "sizes": "36–46",
            "season": L("Autumn–winter", "Jesień–zima", "Осінь–зима"),
        },
    ),
    P(
        "clothing",
        L("Senvo Shell rain jacket", "Kurtka przeciwdeszczowa Senvo Shell", "Дощовик Senvo Shell"),
        L(
            "Light waterproof jacket that packs into its own pocket",
            "Lekka nieprzemakalna kurtka, która mieści się we własnej kieszeni",
            "Легка непромокна куртка, що складається у власну кишеню",
        ),
        "2900", 64, "Northtrail",
        {
            "material": L("Nylon with a membrane", "Nylon z membraną", "Нейлон із мембраною"),
            "fit": REGULAR,
            "sizes": "S–XXL",
            "season": L("Spring–autumn", "Wiosna–jesień", "Весна–осінь"),
        },
    ),
    # --- Home ---
    P(
        "home",
        L("Brennic Steel electric kettle", "Czajnik elektryczny Brennic Steel", "Електрочайник Brennic Steel"),
        L(
            "Fast kettle with temperature presets for tea and coffee",
            "Szybki czajnik z ustawieniami temperatury do herbaty i kawy",
            "Швидкий чайник із режимами температури для чаю та кави",
        ),
        "1690", 68, "HomeNest",
        {
            "volume_l": "1.7",
            "power_w": "2200",
            "material": STEEL,
            "modes": L("5 temperatures", "5 temperatur", "5 температур"),
        },
    ),
    P(
        "home",
        L("Brennic Vortex blender", "Blender Brennic Vortex", "Блендер Brennic Vortex"),
        L(
            "Powerful blender for smoothies, soups and crushed ice",
            "Mocny blender do smoothie, zup i kruszenia lodu",
            "Потужний блендер для смузі, супів і колотого льоду",
        ),
        "3290", 71, "HomeNest",
        {
            "power_w": "1200",
            "volume_l": "1.5",
            "speeds": "6",
            "material": L("Tritan", "Tritan", "Тритан"),
        },
    ),
    P(
        "home",
        L("Brennic Barista espresso machine", "Ekspres do kawy Brennic Barista", "Кавоварка Brennic Barista"),
        L(
            "Espresso machine with a milk frother for cappuccino at home",
            "Ekspres ciśnieniowy ze spieniaczem mleka do cappuccino w domu",
            "Ріжкова кавоварка з капучинатором для капучино вдома",
        ),
        "12900", 75, "TechHub",
        {
            "power_w": "1350",
            "volume_l": "1.8",
            "modes": L("Espresso, cappuccino, hot water", "Espresso, cappuccino, gorąca woda", "Еспресо, капучино, гаряча вода"),
            "material": STEEL,
        },
    ),
    P(
        "home",
        L("Velisse Cedar & Vanilla scented candle", "Świeca zapachowa Velisse Cedr i wanilia", "Аромасвічка Velisse «Кедр і ваніль»"),
        L(
            "Soy wax candle that burns for about 40 hours",
            "Świeca z wosku sojowego, pali się około 40 godzin",
            "Свічка із соєвого воску, горить близько 40 годин",
        ),
        "590", 45, "Glowberry",
        {
            "scent": L("Cedar and vanilla", "Cedr i wanilia", "Кедр і ваніль"),
            "material": L("Soy wax", "Wosk sojowy", "Соєвий віск"),
            "weight_g": "220",
        },
    ),
    P(
        "home",
        L("Kalmo Soft throw blanket", "Koc Kalmo Soft", "Плед Kalmo Soft"),
        L(
            "Soft fleece throw for cold evenings on the sofa",
            "Miękki polarowy koc na chłodne wieczory na kanapie",
            "М'який флісовий плед для холодних вечорів на дивані",
        ),
        "990", 58, "HomeNest",
        {
            "material": L("Microfleece", "Mikropolar", "Мікрофліс"),
            "dimensions_cm": "150 × 200",
            "fabric_weight_gsm": "280",
        },
    ),
    P(
        "home",
        L("Lumeva New Year curtain lights, 3 m", "Noworoczna kurtyna świetlna Lumeva, 3 m", "Новорічна штора-гірлянда Lumeva, 3 м"),
        L(
            "Warm white LED curtain for windows and walls, 8 modes",
            "Ciepłobiała kurtyna LED na okna i ściany, 8 trybów",
            "Світлодіодна штора теплого білого світла для вікон і стін, 8 режимів",
        ),
        "1150", 57, "HomeNest",
        {
            "leds": "300",
            "length_m": "3 × 2",
            "modes": "8",
            "power_w": "6",
        },
    ),
    P(
        "home",
        L("Lumeva New Year tree ornaments, set of 24", "Noworoczne bombki Lumeva, 24 szt.", "Новорічні ялинкові прикраси Lumeva, 24 шт."),
        L(
            "Glass baubles in gold and deep green",
            "Szklane bombki w kolorze złota i butelkowej zieleni",
            "Скляні кульки в золотому та смарагдовому кольорах",
        ),
        "780", 56, "HomeNest",
        {
            "pieces": "24",
            "material": L("Glass", "Szkło", "Скло"),
            "diameter_cm": "6",
        },
    ),
    P(
        "home",
        L("Kalmo sateen bed linen set", "Komplet pościeli Kalmo Sateen", "Комплект постільної білизни Kalmo Sateen"),
        L(
            "Smooth cotton sateen: duvet cover, sheet and two pillowcases",
            "Gładka satyna bawełniana: poszwa, prześcieradło i dwie poszewki",
            "Гладкий бавовняний сатин: підковдра, простирадло і дві наволочки",
        ),
        "2490", 63, "HomeNest",
        {
            "material": L("Cotton sateen", "Satyna bawełniana", "Бавовняний сатин"),
            "sizes": L("Double, 200 × 220 cm", "Podwójny, 200 × 220 cm", "Двоспальний, 200 × 220 см"),
            "pieces": "4",
        },
    ),
    P(
        "home",
        L("Brennic Stone 28 frying pan", "Patelnia Brennic Stone 28", "Сковорода Brennic Stone 28"),
        L(
            "Non-stick pan for every hob, induction included",
            "Patelnia z powłoką nieprzywierającą na każdą płytę, także indukcyjną",
            "Сковорода з антипригарним покриттям для всіх плит, зокрема індукційних",
        ),
        "1390", 60, "HomeNest",
        {
            "diameter_cm": "28",
            "material": L("Aluminium, stone coating", "Aluminium, powłoka kamienna", "Алюміній, кам'яне покриття"),
            "weight_g": "1100",
        },
    ),
    P(
        "home",
        L("Mireo Mist humidifier", "Nawilżacz powietrza Mireo Mist", "Зволожувач повітря Mireo Mist"),
        L(
            "Quiet ultrasonic humidifier for bedrooms up to 30 m²",
            "Cichy ultradźwiękowy nawilżacz do sypialni do 30 m²",
            "Тихий ультразвуковий зволожувач для спалень до 30 м²",
        ),
        "2190", 70, "TechHub",
        {
            "volume_l": "4",
            "power_w": "25",
            "modes": L("3 levels, night mode", "3 poziomy, tryb nocny", "3 рівні, нічний режим"),
        },
    ),
    # --- Phones & Tablets ---
    # Smartphones: one common set of codes
    P(
        "phones-tablets",
        L("Lyntra A3 smartphone", "Smartfon Lyntra A3", "Смартфон Lyntra A3"),
        L(
            "Budget phone with a big battery for calls, chats and maps",
            "Budżetowy telefon z dużą baterią do rozmów, czatów i map",
            "Бюджетний смартфон із великим акумулятором для дзвінків, месенджерів і карт",
        ),
        "4990", 72, "PixelPort",
        {
            "screen": "6.5\"",
            "cpu": cores(8, "2.2"),
            "ram": "4 GB",
            "storage": "128 GB",
            "camera_mp": "50",
            "battery_mah": "5000",
        },
    ),
    P(
        "phones-tablets",
        L("Vantro M7 smartphone", "Smartfon Vantro M7", "Смартфон Vantro M7"),
        L(
            "Balanced mid-range phone with a smooth 120 Hz screen",
            "Zrównoważony telefon ze średniej półki z płynnym ekranem 120 Hz",
            "Збалансований смартфон середнього класу з плавним екраном 120 Гц",
        ),
        "9490", 70, "TechHub",
        {
            "screen": "6.6\"",
            "cpu": cores(8, "2.6"),
            "ram": "8 GB",
            "storage": "256 GB",
            "camera_mp": "64",
            "battery_mah": "5000",
        },
    ),
    P(
        "phones-tablets",
        L("Ciravo Mini smartphone", "Smartfon Ciravo Mini", "Смартфон Ciravo Mini"),
        L(
            "Compact phone that sits comfortably in one hand",
            "Kompaktowy telefon, który wygodnie leży w jednej dłoni",
            "Компактний смартфон, який зручно тримати однією рукою",
        ),
        "14990", 74, "StyleLab",
        {
            "screen": "5.9\"",
            "cpu": cores(8, "3.0"),
            "ram": "8 GB",
            "storage": "256 GB",
            "camera_mp": "50",
            "battery_mah": "4200",
        },
    ),
    P(
        "phones-tablets",
        L("Sorvik X Pro smartphone", "Smartfon Sorvik X Pro", "Смартфон Sorvik X Pro"),
        L(
            "Flagship with a triple camera and fast charging",
            "Flagowiec z potrójnym aparatem i szybkim ładowaniem",
            "Флагман із потрійною камерою та швидкою зарядкою",
        ),
        "38990", 86, "PixelPort",
        {
            "screen": "6.7\"",
            "cpu": cores(8, "3.3"),
            "ram": "12 GB",
            "storage": "512 GB",
            "camera_mp": "200",
            "battery_mah": "5100",
        },
    ),
    P(
        "phones-tablets",
        L("Belmora Fold smartphone", "Smartfon Belmora Fold", "Смартфон Belmora Fold"),
        L(
            "Foldable phone that opens into a small tablet",
            "Składany telefon, który rozkłada się w mały tablet",
            "Складаний смартфон, що розкривається в невеликий планшет",
        ),
        "54990", 88, "PixelPort",
        {
            "screen": "7.6\"",
            "cpu": cores(8, "3.3"),
            "ram": "12 GB",
            "storage": "512 GB",
            "camera_mp": "50",
            "battery_mah": "4400",
        },
    ),
    # Tablets: one common set of codes
    P(
        "phones-tablets",
        L("Lyntra Tab 10 tablet", "Tablet Lyntra Tab 10", "Планшет Lyntra Tab 10"),
        L(
            "Family tablet for films, books and video calls",
            "Rodzinny tablet do filmów, książek i rozmów wideo",
            "Сімейний планшет для фільмів, книжок і відеодзвінків",
        ),
        "6490", 71, "PixelPort",
        {
            "screen": "10.1\"",
            "cpu": cores(8, "2.0"),
            "ram": "4 GB",
            "storage": "64 GB",
            "battery_hours": "12",
            "weight_g": "460",
        },
    ),
    P(
        "phones-tablets",
        L("Vantro Pad 11 tablet", "Tablet Vantro Pad 11", "Планшет Vantro Pad 11"),
        L(
            "Light tablet with a sharp screen for study and drawing",
            "Lekki tablet z ostrym ekranem do nauki i rysowania",
            "Легкий планшет із чітким екраном для навчання та малювання",
        ),
        "13900", 73, "TechHub",
        {
            "screen": "11\"",
            "cpu": cores(8, "2.8"),
            "ram": "8 GB",
            "storage": "128 GB",
            "battery_hours": "13",
            "weight_g": "490",
        },
    ),
    P(
        "phones-tablets",
        L("Sorvik Tab Pro 13 tablet", "Tablet Sorvik Tab Pro 13", "Планшет Sorvik Tab Pro 13"),
        L(
            "Large professional tablet for creative work",
            "Duży profesjonalny tablet do pracy twórczej",
            "Великий професійний планшет для творчої роботи",
        ),
        "29990", 78, "PixelPort",
        {
            "screen": "13\"",
            "cpu": cores(10, "3.4"),
            "ram": "16 GB",
            "storage": "512 GB",
            "battery_hours": "10",
            "weight_g": "640",
        },
    ),
    P(
        "phones-tablets",
        L("Inkora 6 e-reader", "Czytnik e-booków Inkora 6", "Електронна книга Inkora 6"),
        L(
            "Glare-free E Ink screen and weeks of battery life",
            "Matowy ekran E Ink bez odblasków i tygodnie pracy na baterii",
            "Екран E Ink без відблисків і тижні роботи від батареї",
        ),
        "5290", 70, "PageTurn",
        {
            "screen": "6\"",
            "storage": "16 GB",
            "battery_days": "35",
            "backlight": L("Adjustable warm light", "Regulowane ciepłe światło", "Регульоване тепле підсвічування"),
            "weight_g": "175",
        },
    ),
    # Low margin on purpose: a popular product that earns little (analytics demo)
    P(
        "phones-tablets",
        L("Voltrin 10000 power bank", "Powerbank Voltrin 10000", "Павербанк Voltrin 10000"),
        L(
            "Slim power bank that charges a phone about twice",
            "Smukły powerbank, który naładuje telefon mniej więcej dwa razy",
            "Тонкий павербанк, що зарядить телефон приблизно двічі",
        ),
        "1290", 93, "PixelPort",
        {
            "battery_mah": "10000",
            "output_w": "22.5",
            "ports": "USB-C, USB-A",
            "weight_g": "210",
        },
    ),
    P(
        "phones-tablets",
        L("Voltrin 65 W charger", "Ładowarka Voltrin 65 W", "Зарядний пристрій Voltrin 65 Вт"),
        L(
            "Compact GaN charger for a laptop, tablet and phone at once",
            "Kompaktowa ładowarka GaN do laptopa, tabletu i telefonu jednocześnie",
            "Компактна GaN-зарядка для ноутбука, планшета й телефона одночасно",
        ),
        "1590", 66, "TechHub",
        {
            "output_w": "65",
            "ports": "2 × USB-C, USB-A",
            "weight_g": "120",
        },
    ),
    P(
        "phones-tablets",
        L("Kalvra Clear phone case", "Etui na smartfon Kalvra Clear", "Чохол для смартфона Kalvra Clear"),
        L(
            "Clear shockproof case with raised edges",
            "Przezroczyste etui odporne na wstrząsy z podwyższonymi krawędziami",
            "Прозорий протиударний чохол із підвищеними бортиками",
        ),
        "390", 48, "PixelPort",
        {
            "material": L("TPU", "TPU", "Термополіуретан"),
            "compatibility": L("6.1–6.7\" phones", "Telefony 6,1–6,7\"", "Смартфони 6,1–6,7\""),
            "weight_g": "35",
        },
    ),
    P(
        "phones-tablets",
        L("Voltrin Pad wireless charger", "Ładowarka bezprzewodowa Voltrin Pad", "Бездротова зарядка Voltrin Pad"),
        L(
            "15 W charging pad for phones and earbuds",
            "Podkładka ładująca 15 W do telefonów i słuchawek",
            "Зарядна підставка на 15 Вт для телефонів і навушників",
        ),
        "890", 63, "PixelPort",
        {
            "output_w": "15",
            "connection": "USB-C",
            "compatibility": L("Qi phones and earbuds", "Telefony i słuchawki z Qi", "Смартфони й навушники з Qi"),
        },
    ),
    P(
        "phones-tablets",
        L("Voltrin USB-C cable, 2 m", "Kabel USB-C Voltrin, 2 m", "Кабель USB-C Voltrin, 2 м"),
        L(
            "Braided cable for fast charging and data transfer",
            "Oplatany kabel do szybkiego ładowania i przesyłania danych",
            "Кабель в обплетенні для швидкої зарядки та передачі даних",
        ),
        "350", 58, "PixelPort",
        {
            "length_m": "2",
            "output_w": "100",
            "connection": "USB-C / USB-C",
        },
    ),
    # --- Sports & Outdoors ---
    P(
        "sport-outdoor",
        L("Stridon Flow yoga mat", "Mata do jogi Stridon Flow", "Килимок для йоги Stridon Flow"),
        L(
            "Non-slip mat with a carry strap",
            "Antypoślizgowa mata z paskiem do noszenia",
            "Неслизький килимок із ременем для перенесення",
        ),
        "890", 57, "SportZone",
        {
            "thickness_mm": "6",
            "dimensions_cm": "183 × 61",
            "material": "TPE",
        },
    ),
    P(
        "sport-outdoor",
        L("Peakmar adjustable dumbbells, 2 × 10 kg", "Hantle regulowane Peakmar, 2 × 10 kg", "Розбірні гантелі Peakmar, 2 × 10 кг"),
        L(
            "Two dumbbells with plates for training at home",
            "Dwie hantle z obciążeniami do treningu w domu",
            "Дві гантелі з дисками для тренувань удома",
        ),
        "2290", 72, "SportZone",
        {
            "weight_kg": "20",
            "material": L("Cast iron, chrome handles", "Żeliwo, chromowane gryfy", "Чавун, хромовані грифи"),
            "pieces": "14",
        },
    ),
    P(
        "sport-outdoor",
        L("Corvan Dome 3 tent", "Namiot turystyczny Corvan Dome 3", "Туристичний намет Corvan Dome 3"),
        L(
            "Three-person tent you can pitch in ten minutes",
            "Namiot dla trzech osób, który rozbijesz w dziesięć minut",
            "Тримісний намет, який можна поставити за десять хвилин",
        ),
        "6900", 68, "Northtrail",
        {
            "capacity_persons": "3",
            "weight_kg": "3.2",
            "water_resistance": "3000 mm",
            "season": L("3 seasons", "3 sezony", "3 сезони"),
        },
    ),
    P(
        "sport-outdoor",
        L("Corvan Arctic sleeping bag", "Śpiwór Corvan Arctic", "Спальник Corvan Arctic"),
        L(
            "Mummy sleeping bag for chilly spring and autumn nights",
            "Śpiwór typu mumia na chłodne wiosenne i jesienne noce",
            "Спальник-кокон для прохолодних весняних та осінніх ночей",
        ),
        "3400", 66, "Northtrail",
        {
            "temp_rating_c": "−5",
            "weight_kg": "1.4",
            "material": L("Nylon, synthetic fill", "Nylon, syntetyczne wypełnienie", "Нейлон, синтетичний утеплювач"),
        },
    ),
    P(
        "sport-outdoor",
        L("Corvan Ridge 45 hiking backpack", "Plecak trekkingowy Corvan Ridge 45", "Туристичний рюкзак Corvan Ridge 45"),
        L(
            "45-litre backpack with a ventilated back and a rain cover",
            "Plecak 45 l z wentylowanymi plecami i pokrowcem przeciwdeszczowym",
            "Рюкзак на 45 літрів із вентильованою спинкою та дощовим чохлом",
        ),
        "3900", 64, "Northtrail",
        {
            "volume_l": "45",
            "weight_g": "1350",
            "material": NYLON,
            "water_resistant": YES,
        },
    ),
    P(
        "sport-outdoor",
        L("Stridon 750 ml water bottle", "Butelka na wodę Stridon 750 ml", "Пляшка для води Stridon 750 мл"),
        L(
            "Insulated steel bottle that keeps water cold for 24 hours",
            "Termiczna stalowa butelka, utrzymuje chłód przez 24 godziny",
            "Сталева термопляшка, що тримає холод 24 години",
        ),
        "690", 56, "SportZone",
        {
            "volume_ml": "750",
            "heat_hours": "12",
            "material": STEEL,
        },
    ),
    P(
        "sport-outdoor",
        L("Arvex Aero bike helmet", "Kask rowerowy Arvex Aero", "Велошолом Arvex Aero"),
        L(
            "Light ventilated helmet with an adjustable fit",
            "Lekki wentylowany kask z regulacją rozmiaru",
            "Легкий вентильований шолом із регулюванням розміру",
        ),
        "1990", 63, "SportZone",
        {
            "sizes": L("M 54–58 cm, L 58–62 cm", "M 54–58 cm, L 58–62 cm", "M 54–58 см, L 58–62 см"),
            "weight_g": "260",
            "material": L("Polycarbonate, EPS foam", "Poliwęglan, pianka EPS", "Полікарбонат, пінопласт EPS"),
        },
    ),
    P(
        "sport-outdoor",
        L("Arvex City 28 bike", "Rower miejski Arvex City 28", "Міський велосипед Arvex City 28"),
        L(
            "Comfortable city bike with a rack, lights and mudguards",
            "Wygodny rower miejski z bagażnikiem, oświetleniem i błotnikami",
            "Зручний міський велосипед із багажником, фарами та крилами",
        ),
        "24900", 77, "SportZone",
        {
            "sizes": L("Frame M, L", "Rama M, L", "Рама M, L"),
            "gears": "7",
            "weight_kg": "15.8",
            "max_load_kg": "120",
        },
    ),
    P(
        "sport-outdoor",
        L("Stridon Speed jump rope", "Skakanka Stridon Speed", "Скакалка Stridon Speed"),
        L(
            "Adjustable steel-cable rope with ball bearings",
            "Regulowana skakanka ze stalową linką i łożyskami",
            "Регульована скакалка зі сталевим тросом і підшипниками",
        ),
        "320", 56, "SportZone",
        {
            "length_m": "3",
            "material": L("Steel cable, aluminium handles", "Stalowa linka, aluminiowe uchwyty", "Сталевий трос, алюмінієві ручки"),
            "weight_g": "180",
        },
    ),
    P(
        "sport-outdoor",
        L("Peakmar foam roller", "Wałek do masażu Peakmar", "Масажний ролик Peakmar"),
        L(
            "Firm roller for recovery after training",
            "Twardy wałek do regeneracji po treningu",
            "Жорсткий ролик для відновлення після тренувань",
        ),
        "650", 59, "SportZone",
        {
            "dimensions_cm": "33 × 14",
            "material": L("EVA foam", "Pianka EVA", "Пінка EVA"),
            "max_load_kg": "150",
        },
    ),
    P(
        "sport-outdoor",
        L("Kestro Alpine trekking poles", "Kijki trekkingowe Kestro Alpine", "Трекінгові палиці Kestro Alpine"),
        L(
            "A pair of folding aluminium poles with cork grips",
            "Para składanych aluminiowych kijków z korkowymi rękojeściami",
            "Пара складаних алюмінієвих палиць із корковими ручками",
        ),
        "1490", 62, "Northtrail",
        {
            "length_m": "1.05–1.35",
            "weight_g": "480",
            "material": L("Aluminium, cork", "Aluminium, korek", "Алюміній, корок"),
        },
    ),
    P(
        "sport-outdoor",
        L("Peakmar Match football", "Piłka nożna Peakmar Match", "Футбольний м'яч Peakmar Match"),
        L(
            "Stitched match ball for grass and artificial turf",
            "Szyta piłka meczowa na trawę i sztuczną murawę",
            "Зшитий матчевий м'яч для трави та штучного газону",
        ),
        "990", 60, "SportZone",
        {
            "sizes": "5",
            "material": L("PU", "PU", "Поліуретан"),
            "weight_g": "430",
        },
    ),
    P(
        "sport-outdoor",
        L("Stridon resistance bands, set of 5", "Gumy oporowe Stridon, 5 szt.", "Фітнес-гумки Stridon, 5 шт."),
        L(
            "Five latex bands from light to extra strong",
            "Pięć lateksowych gum od lekkiej do bardzo mocnej",
            "П'ять латексних гумок від легкої до дуже сильної",
        ),
        "450", 46, "SportZone",
        {
            "pieces": "5",
            "material": L("Latex", "Lateks", "Латекс"),
            "length_m": "0.6",
        },
    ),
    # --- Beauty & Health ---
    P(
        "beauty-health",
        L("Velisse Hydra moisturising cream", "Krem nawilżający Velisse Hydra", "Зволожувальний крем Velisse Hydra"),
        L(
            "Light daily cream with hyaluronic acid",
            "Lekki krem na co dzień z kwasem hialuronowym",
            "Легкий денний крем із гіалуроновою кислотою",
        ),
        "690", 58, "Glowberry",
        {
            "volume_ml": "50",
            "skin_type": ALL_SKIN,
            "ingredients": L("Hyaluronic acid, squalane", "Kwas hialuronowy, skwalan", "Гіалуронова кислота, сквалан"),
        },
    ),
    P(
        "beauty-health",
        L("Velisse SPF 50 sunscreen", "Krem z filtrem Velisse SPF 50", "Сонцезахисний крем Velisse SPF 50"),
        L(
            "Invisible fluid that protects from UVA and UVB",
            "Niewidoczny fluid chroniący przed UVA i UVB",
            "Невидимий флюїд, що захищає від UVA та UVB",
        ),
        "540", 57, "Glowberry",
        {
            "spf": "50",
            "volume_ml": "50",
            "skin_type": L("Sensitive", "Wrażliwa", "Чутлива"),
        },
    ),
    P(
        "beauty-health",
        L("Morvia Repair shampoo", "Szampon Morvia Repair", "Шампунь Morvia Repair"),
        L(
            "Gentle shampoo for dry and damaged hair",
            "Delikatny szampon do suchych i zniszczonych włosów",
            "Делікатний шампунь для сухого та пошкодженого волосся",
        ),
        "380", 60, "Glowberry",
        {
            "volume_ml": "400",
            "ingredients": L("Keratin, argan oil", "Keratyna, olej arganowy", "Кератин, арганова олія"),
            "scent": L("Almond", "Migdał", "Мигдаль"),
        },
    ),
    # High margin, sells rarely (analytics demo)
    P(
        "beauty-health",
        L("Amberlune Noir eau de parfum", "Woda perfumowana Amberlune Noir", "Парфумована вода Amberlune Noir"),
        L(
            "Warm amber and sandalwood with a hint of bergamot",
            "Ciepły bursztyn i drzewo sandałowe z nutą bergamotki",
            "Теплі амбра та сандал із ноткою бергамоту",
        ),
        "3900", 45, "Glowberry",
        {
            "volume_ml": "50",
            "scent": L("Amber, sandalwood, bergamot", "Bursztyn, drzewo sandałowe, bergamotka", "Амбра, сандал, бергамот"),
            "season": L("Autumn–winter", "Jesień–zima", "Осінь–зима"),
        },
    ),
    P(
        "beauty-health",
        L("Mireo Breeze hair dryer", "Suszarka do włosów Mireo Breeze", "Фен Mireo Breeze"),
        L(
            "Ionic hair dryer with three heat settings and a diffuser",
            "Suszarka z jonizacją, trzema poziomami temperatury i dyfuzorem",
            "Фен з іонізацією, трьома режимами нагріву та дифузором",
        ),
        "2190", 69, "TechHub",
        {
            "power_w": "2000",
            "speeds": "2",
            "modes": L("3 heat settings, cool shot", "3 poziomy temperatury, zimny nawiew", "3 режими нагріву, холодний обдув"),
            "weight_g": "520",
        },
    ),
    P(
        "beauty-health",
        L("Dentiva Sonic electric toothbrush", "Szczoteczka soniczna Dentiva Sonic", "Електрична зубна щітка Dentiva Sonic"),
        L(
            "Sonic toothbrush with a two-minute timer and a travel case",
            "Szczoteczka soniczna z dwuminutowym timerem i etui podróżnym",
            "Звукова зубна щітка з двохвилинним таймером і дорожнім футляром",
        ),
        "1790", 67, "Glowberry",
        {
            "battery_days": "30",
            "modes": "4",
            "water_resistance": "IPX7",
        },
    ),
    P(
        "beauty-health",
        L("Peakmar Relief massage gun", "Pistolet do masażu Peakmar Relief", "Масажний пістолет Peakmar Relief"),
        L(
            "Percussion massager with six heads for tired muscles",
            "Masażer perkusyjny z sześcioma końcówkami na zmęczone mięśnie",
            "Перкусійний масажер із шістьма насадками для втомлених м'язів",
        ),
        "2890", 70, "SportZone",
        {
            "speeds": "5",
            "battery_hours": "6",
            "pieces": "6",
            "weight_g": "900",
        },
    ),
    P(
        "beauty-health",
        L("Dovra Body smart scale", "Inteligentna waga Dovra Body", "Розумні ваги Dovra Body"),
        L(
            "Bathroom scale that tracks weight, body fat and muscle mass in the app",
            "Waga łazienkowa, która śledzi w aplikacji wagę, tkankę tłuszczową i mięśnie",
            "Підлогові ваги, що відстежують у застосунку вагу, жир і м'язову масу",
        ),
        "1290", 65, "PixelPort",
        {
            "max_load_kg": "180",
            "connection": "Bluetooth 5.0",
            "dimensions_cm": "30 × 30",
        },
    ),
    P(
        "beauty-health",
        L("Velisse Winter Care gift set", "Zestaw prezentowy Velisse Zimowa pielęgnacja", "Подарунковий набір Velisse «Зимовий догляд»"),
        L(
            "Hand cream, lip balm and body lotion in a festive box",
            "Krem do rąk, balsam do ust i balsam do ciała w świątecznym pudełku",
            "Крем для рук, бальзам для губ і лосьйон для тіла у святковій коробці",
        ),
        "1190", 55, "Glowberry",
        {
            "pieces": "3",
            "scent": L("Cranberry and cinnamon", "Żurawina i cynamon", "Журавлина й кориця"),
            "skin_type": DRY_SKIN,
        },
    ),
    P(
        "beauty-health",
        L("Morvia Shea hand cream", "Krem do rąk Morvia Shea", "Крем для рук Morvia Shea"),
        L(
            "Nourishing hand cream for frosty days",
            "Odżywczy krem do rąk na mroźne dni",
            "Живильний крем для рук на морозні дні",
        ),
        "260", 47, "Glowberry",
        {
            "volume_ml": "75",
            "ingredients": L("Shea butter, glycerin", "Masło shea, gliceryna", "Масло ші, гліцерин"),
            "skin_type": DRY_SKIN,
        },
    ),
    P(
        "beauty-health",
        L("Mireo Groom trimmer", "Trymer Mireo Groom", "Тример Mireo Groom"),
        L(
            "Beard and hair trimmer with five combs and a washable head",
            "Trymer do brody i włosów z pięcioma nasadkami i zmywalną głowicą",
            "Тример для бороди та волосся з п'ятьма насадками, головку можна мити",
        ),
        "1590", 66, "TechHub",
        {
            "battery_hours": "1.5",
            "pieces": "5",
            "water_resistance": "IPX6",
        },
    ),
    P(
        "beauty-health",
        L("Velisse Calm aroma diffuser", "Dyfuzor zapachowy Velisse Calm", "Аромадифузор Velisse Calm"),
        L(
            "Ultrasonic diffuser with a soft light and a timer",
            "Ultradźwiękowy dyfuzor z delikatnym światłem i timerem",
            "Ультразвуковий дифузор із м'яким підсвічуванням і таймером",
        ),
        "1390", 58, "HomeNest",
        {
            "volume_ml": "300",
            "power_w": "12",
            "modes": L("Timer 1/3/6 h, 7 light colours", "Timer 1/3/6 godz., 7 kolorów światła", "Таймер 1/3/6 год, 7 кольорів підсвічування"),
        },
    ),
    # --- Books & Games ---
    # Books: one common set of codes
    P(
        "books-games",
        L("City Without Shadows, a novel", "Powieść „Miasto bez cieni”", "Роман «Місто без тіней»"),
        L(
            "A detective story set in a city where the lights never go out",
            "Kryminał w mieście, w którym światła nigdy nie gasną",
            "Детектив у місті, де ніколи не гасне світло",
        ),
        "420", 64, "PageTurn",
        {
            "author": L("Olesia Darvan", "Olesia Darwan", "Олеся Дарван"),
            "pages": "352",
            "cover": HARDCOVER,
            "language": UKRAINIAN,
        },
    ),
    P(
        "books-games",
        L("The Last Station, a novel", "Powieść „Ostatnia stacja”", "Роман «Остання станція»"),
        L(
            "A warm story about a train journey across Europe",
            "Ciepła opowieść o podróży pociągiem przez Europę",
            "Тепла історія про подорож потягом через Європу",
        ),
        "380", 62, "PageTurn",
        {
            "author": L("Marek Wolan", "Marek Wolan", "Марек Волан"),
            "pages": "288",
            "cover": PAPERBACK,
            "language": UKRAINIAN,
        },
    ),
    P(
        "books-games",
        L("Habits That Work, a book", "Książka „Nawyki, które działają”", "Книга «Звички, що працюють»"),
        L(
            "A practical guide to small daily changes",
            "Praktyczny poradnik o małych codziennych zmianach",
            "Практичний посібник про маленькі щоденні зміни",
        ),
        "450", 60, "PageTurn",
        {
            "author": L("Ivanna Rost", "Iwanna Rost", "Іванна Рост"),
            "pages": "240",
            "cover": PAPERBACK,
            "language": UKRAINIAN,
        },
    ),
    P(
        "books-games",
        L("Mountains: Light and Stone, an art book", "Album „Góry. Światło i kamień”", "Артбук «Гори. Світло і камінь»"),
        L(
            "Large photo album of mountain landscapes",
            "Duży album ze zdjęciami górskich krajobrazów",
            "Великий фотоальбом гірських краєвидів",
        ),
        "1250", 58, "PageTurn",
        {
            "author": L("Taras Verkholiak", "Taras Werchołak", "Тарас Верхоляк"),
            "pages": "208",
            "cover": HARDCOVER,
            "language": L("Ukrainian, English", "ukraiński, angielski", "українська, англійська"),
        },
    ),
    # Board and card games: one common set of codes
    P(
        "books-games",
        L("New Year Rush board game", "Gra planszowa „Noworoczne zamieszanie”", "Настільна гра «Новорічний переполох»"),
        L(
            "A quick party game for the whole family on holiday evenings",
            "Szybka gra imprezowa dla całej rodziny na świąteczne wieczory",
            "Швидка гра для всієї родини на святкові вечори",
        ),
        "790", 56, "PageTurn",
        {
            "players": "2–8",
            "age_min": "6+",
            "play_time_min": "20",
            "language": GAME_LANGUAGES,
        },
    ),
    P(
        "books-games",
        L("Trade Routes board game", "Gra planszowa „Szlaki handlowe”", "Настільна гра «Торгові шляхи»"),
        L(
            "A strategy game about building a merchant empire",
            "Gra strategiczna o budowaniu kupieckiego imperium",
            "Стратегія про побудову торгової імперії",
        ),
        "1890", 61, "PageTurn",
        {
            "players": "2–4",
            "age_min": "12+",
            "play_time_min": "90",
            "language": GAME_LANGUAGES,
        },
    ),
    P(
        "books-games",
        L("Lighthouse Mystery board game", "Gra planszowa „Tajemnica latarni”", "Настільна гра «Таємниця маяка»"),
        L(
            "A cooperative detective game: solve the case together",
            "Kooperacyjna gra detektywistyczna: rozwiążcie sprawę razem",
            "Кооперативний детектив: розкрийте справу разом",
        ),
        "1290", 59, "PageTurn",
        {
            "players": "1–4",
            "age_min": "14+",
            "play_time_min": "60",
            "language": GAME_LANGUAGES,
        },
    ),
    P(
        "books-games",
        L("Owls & Mice card game", "Gra karciana „Sowy i myszki”", "Карткова гра «Сови й мишки»"),
        L(
            "A simple card game for kids and parents",
            "Prosta gra karciana dla dzieci i rodziców",
            "Проста карткова гра для дітей і батьків",
        ),
        "350", 57, "PageTurn",
        {
            "players": "2–5",
            "age_min": "5+",
            "play_time_min": "15",
            "language": GAME_LANGUAGES,
        },
    ),
    P(
        "books-games",
        L("Winter Town jigsaw puzzle, 1000 pieces", "Puzzle „Zimowe miasteczko”, 1000 elementów", "Пазл «Зимове містечко», 1000 елементів"),
        L(
            "A snowy old town at dusk, a cosy puzzle for long evenings",
            "Zaśnieżone stare miasteczko o zmierzchu, przytulne puzzle na długie wieczory",
            "Засніжене старе містечко в сутінках, затишний пазл для довгих вечорів",
        ),
        "480", 57, "PageTurn",
        {
            "pieces": "1000",
            "dimensions_cm": "68 × 48",
            "age_min": "12+",
        },
    ),
    P(
        "books-games",
        L("Vexo Pulse wireless gamepad", "Bezprzewodowy pad Vexo Pulse", "Бездротовий геймпад Vexo Pulse"),
        L(
            "Wireless controller with vibration for PC and phone",
            "Bezprzewodowy kontroler z wibracjami do PC i telefonu",
            "Бездротовий контролер із вібрацією для ПК і телефона",
        ),
        "1690", 68, "TechHub",
        {
            "connection": "Bluetooth 5.2, USB-C",
            "battery_hours": "20",
            "compatibility": L("PC, Android, iOS", "PC, Android, iOS", "ПК, Android, iOS"),
            "weight_g": "230",
        },
    ),
    P(
        "books-games",
        L("Inkora 2027 weekly planner", "Planer tygodniowy Inkora 2027", "Щотижневик Inkora 2027"),
        L(
            "Dated weekly planner with pages for goals and habits",
            "Kalendarz tygodniowy z datami i stronami na cele i nawyki",
            "Щотижневик із датами та сторінками для цілей і звичок",
        ),
        "340", 49, "PageTurn",
        {
            "pages": "192",
            "cover": HARDCOVER,
            "language": UKRAINIAN,
            "dimensions_cm": "15 × 21",
        },
    ),
    P(
        "books-games",
        L("Vexo 3×3 speed cube", "Kostka Vexo 3×3", "Кубик-головоломка Vexo 3×3"),
        L(
            "Smooth speed cube for beginners and fast solvers",
            "Płynna kostka speedcube dla początkujących i szybkich układaczy",
            "Плавний швидкісний кубик для новачків і спідкуберів",
        ),
        "290", 58, "PageTurn",
        {
            "dimensions_cm": "5.6 × 5.6 × 5.6",
            "age_min": "8+",
            "material": L("Plastic", "Tworzywo sztuczne", "Пластик"),
        },
    ),
]
