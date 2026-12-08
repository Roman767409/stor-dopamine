"""Second catalog extension: 2 more categories and 60 more products (160 in all).

The same rules as seed_catalog_data.py, whose helpers and product layout this
module reuses: everything is made up (brands, models, authors, sellers), the
Ukrainian title is the base title, spec values are text in en/pl/uk or a plain
string, and the purchase cost is a percent of the price.

New comparison groups (one set of spec codes, several sellers, different
prices): portable speakers, power banks (with "Павербанк Voltrin 10000"),
backpacks (with "Рюкзак для ноутбука"), coffee machines (with "Кавоварка
Brennic Barista"), dry cat food and construction sets; one more tablet and one
more pair of running shoes join the existing groups.

Costs are mostly 55-80 % of the price. Pet food has a thin margin (85-88 %, still
above the 10 % margin of the LOW_MARGIN advice, so the power bank stays the only
low-margin scenario of the demo history) and a few small items a wide one.
"""

from seed_catalog_data import (
    ALL_SKIN,
    GAME_LANGUAGES,
    HARDCOVER,
    NO,
    NYLON,
    PAPERBACK,
    REGULAR,
    STEEL,
    UKRAINIAN,
    WINTER,
    YES,
    CatalogProduct,
    L,
    P,
    cores,
)
from seed_catalog_data import SELLERS as FIRST_SELLERS

CATEGORIES = [
    ("kids-toys", L("Kids & Toys", "Dzieci i zabawki", "Діти й іграшки")),
    ("pets", L("Pet Supplies", "Dla zwierząt", "Для тварин")),
]

# The 8 sellers of the first extension plus 2 new ones
SELLERS = [*FIRST_SELLERS, "LittleLoft", "Purrfield"]

CATS = L("Cats", "Koty", "Коти")
DOGS = L("Dogs", "Psy", "Собаки")
CATS_AND_DOGS = L("Cats and small dogs", "Koty i małe psy", "Коти й невеликі собаки")
PLUSH = L("Plush", "Plusz", "Плюш")
WOOD = L("Wood", "Drewno", "Дерево")
PLASTIC = L("Plastic", "Tworzywo sztuczne", "Пластик")
USB_BATTERY = L("Built-in battery, USB charging", "Wbudowany akumulator, ładowanie USB", "Вбудований акумулятор, зарядка через USB")

PRODUCTS: list[CatalogProduct] = [
    # --- Electronics ---
    # Portable speakers: one common set of codes
    P(
        "electronics",
        L("Auvren Boom portable speaker", "Głośnik przenośny Auvren Boom", "Портативна колонка Auvren Boom"),
        L(
            "Loud waterproof speaker with deep bass for parties outdoors",
            "Głośny wodoodporny głośnik z głębokim basem na imprezy na świeżym powietrzu",
            "Гучна водонепроникна колонка з глибоким басом для вечірок просто неба",
        ),
        "2490", 66, "TechHub",
        {
            "battery_hours": "16",
            "bluetooth": "5.3",
            "water_resistance": "IP67",
            "weight_g": "620",
        },
    ),
    P(
        "electronics",
        L("Pellan Go mini speaker", "Mini głośnik Pellan Go", "Міні-колонка Pellan Go"),
        L(
            "Pocket-sized speaker with a strap for a backpack or a bike",
            "Kieszonkowy głośnik z paskiem do plecaka lub roweru",
            "Кишенькова колонка з ремінцем для рюкзака чи велосипеда",
        ),
        "1190", 62, "PixelPort",
        {
            "battery_hours": "10",
            "bluetooth": "5.1",
            "water_resistance": "IPX5",
            "weight_g": "210",
        },
    ),
    P(
        "electronics",
        L("Myrrin Party XL speaker", "Głośnik Myrrin Party XL", "Колонка Myrrin Party XL"),
        L(
            "Big party speaker with lights and a microphone input",
            "Duży głośnik imprezowy z podświetleniem i wejściem na mikrofon",
            "Велика колонка для вечірок із підсвічуванням і входом для мікрофона",
        ),
        "6900", 74, "HomeNest",
        {
            "battery_hours": "12",
            "bluetooth": "5.3",
            "water_resistance": "IPX4",
            "weight_g": "5400",
        },
    ),
    P(
        "electronics",
        L("Talvo View 27 monitor", "Monitor Talvo View 27", "Монітор Talvo View 27"),
        L(
            "27-inch monitor with a sharp picture for work and films",
            "Monitor 27 cali z ostrym obrazem do pracy i filmów",
            "27-дюймовий монітор із чітким зображенням для роботи та фільмів",
        ),
        "9900", 77, "TechHub",
        {
            "screen": "27\"",
            "resolution": "2560 × 1440",
            "connection": "HDMI, DisplayPort, USB-C",
            "power_w": "35",
            "weight_kg": "4.6",
        },
    ),
    P(
        "electronics",
        L("Vexo Glide wireless mouse", "Mysz bezprzewodowa Vexo Glide", "Бездротова миша Vexo Glide"),
        L(
            "Quiet mouse that works with two devices at once",
            "Cicha mysz, która działa z dwoma urządzeniami jednocześnie",
            "Тиха миша, що працює з двома пристроями одночасно",
        ),
        "890", 63, "PixelPort",
        {
            "connection": "Bluetooth, 2.4 GHz",
            "battery_days": "90",
            "weight_g": "85",
        },
    ),
    # --- Phones & Tablets ---
    P(
        "phones-tablets",
        L("Ciravo Tab 8 tablet", "Tablet Ciravo Tab 8", "Планшет Ciravo Tab 8"),
        L(
            "Compact tablet that fits a jacket pocket, for reading and maps",
            "Kompaktowy tablet, który zmieści się w kieszeni kurtki, do czytania i map",
            "Компактний планшет, що вміщається в кишеню куртки, для читання й карт",
        ),
        "4290", 70, "StyleLab",
        {
            "screen": "8.7\"",
            "cpu": cores(8, "2.0"),
            "ram": "3 GB",
            "storage": "32 GB",
            "battery_hours": "11",
            "weight_g": "340",
        },
    ),
    # Power banks (same codes as "Павербанк Voltrin 10000")
    P(
        "phones-tablets",
        L("Lyntra Slim 5000 power bank", "Powerbank Lyntra Slim 5000", "Павербанк Lyntra Slim 5000"),
        L(
            "Card-thin power bank for one quick top-up",
            "Cienki jak karta powerbank na jedno szybkie doładowanie",
            "Тонкий, як картка, павербанк для одного швидкого підзаряджання",
        ),
        "790", 64, "TechHub",
        {
            "battery_mah": "5000",
            "output_w": "20",
            "ports": "USB-C",
            "weight_g": "120",
        },
    ),
    P(
        "phones-tablets",
        L("Kestro Rugged 20000 power bank", "Powerbank Kestro Rugged 20000", "Павербанк Kestro Rugged 20000"),
        L(
            "Shockproof power bank with a torch for hikes",
            "Wstrząsoodporny powerbank z latarką na wędrówki",
            "Протиударний павербанк із ліхтариком для походів",
        ),
        "2490", 68, "Northtrail",
        {
            "battery_mah": "20000",
            "output_w": "18",
            "ports": "USB-C, 2 × USB-A",
            "weight_g": "450",
        },
    ),
    P(
        "phones-tablets",
        L("Sorvik Max 25000 power bank", "Powerbank Sorvik Max 25000", "Павербанк Sorvik Max 25000"),
        L(
            "High-capacity power bank that also charges a laptop",
            "Pojemny powerbank, który naładuje też laptopa",
            "Ємний павербанк, що заряджає навіть ноутбук",
        ),
        "3290", 72, "PixelPort",
        {
            "battery_mah": "25000",
            "output_w": "100",
            "ports": "2 × USB-C, USB-A",
            "weight_g": "560",
        },
    ),
    P(
        "phones-tablets",
        L("Kalvra Grip car phone holder", "Uchwyt samochodowy Kalvra Grip", "Автотримач для телефона Kalvra Grip"),
        L(
            "Magnetic vent holder that keeps the phone steady on bumpy roads",
            "Magnetyczny uchwyt na kratkę, który trzyma telefon pewnie na wybojach",
            "Магнітний тримач на решітку, що надійно тримає телефон на вибоїнах",
        ),
        "490", 56, "PixelPort",
        {
            "compatibility": L("Phones up to 6.9\"", "Telefony do 6,9\"", "Смартфони до 6,9\""),
            "material": L("Aluminium, silicone", "Aluminium, silikon", "Алюміній, силікон"),
            "weight_g": "60",
        },
    ),
    # --- Accessories ---
    # Backpacks (same codes as "Рюкзак для ноутбука")
    P(
        "accessories",
        L("Taluma Commute backpack", "Plecak miejski Taluma Commute", "Міський рюкзак Taluma Commute"),
        L(
            "Slim city backpack with a hidden pocket for a phone and keys",
            "Smukły plecak miejski z ukrytą kieszenią na telefon i klucze",
            "Тонкий міський рюкзак із прихованою кишенею для телефона й ключів",
        ),
        "2400", 64, "PixelPort",
        {
            "volume_l": "20",
            "laptop_size": "14\"",
            "material": L("Recycled polyester", "Poliester z recyklingu", "Перероблений поліестер"),
            "water_resistant": YES,
        },
    ),
    P(
        "accessories",
        L("Corvan Daypack 22 backpack", "Plecak Corvan Daypack 22", "Рюкзак Corvan Daypack 22"),
        L(
            "Light daypack for the city and short walks out of town",
            "Lekki plecak na co dzień, do miasta i na krótkie wypady za miasto",
            "Легкий рюкзак на щодень для міста й коротких прогулянок за місто",
        ),
        "1490", 61, "Northtrail",
        {
            "volume_l": "22",
            "laptop_size": "15\"",
            "material": NYLON,
            "water_resistant": YES,
        },
    ),
    P(
        "accessories",
        L("Ellmar Heritage leather backpack", "Skórzany plecak Ellmar Heritage", "Шкіряний рюкзак Ellmar Heritage"),
        L(
            "Classic leather backpack that gets more beautiful with time",
            "Klasyczny skórzany plecak, który z czasem nabiera charakteru",
            "Класичний шкіряний рюкзак, що з часом стає лише гарнішим",
        ),
        "5900", 66, "StyleLab",
        {
            "volume_l": "16",
            "laptop_size": "13\"",
            "material": L("Genuine leather", "Skóra naturalna", "Натуральна шкіра"),
            "water_resistant": NO,
        },
    ),
    P(
        "accessories",
        L("Rivka silk scarf", "Jedwabna chusta Rivka", "Шовкова хустка Rivka"),
        L(
            "Silk square with a botanical print, to wear on the neck or a bag",
            "Jedwabna chusta z roślinnym wzorem do noszenia na szyi lub przy torebce",
            "Шовкова хустка з рослинним принтом на шию чи сумку",
        ),
        "1290", 55, "Glowberry",
        {
            "material": L("Silk", "Jedwab", "Шовк"),
            "dimensions_cm": "70 × 70",
            "weight_g": "40",
        },
    ),
    P(
        "accessories",
        L("Halvren Touch leather gloves", "Skórzane rękawiczki Halvren Touch", "Шкіряні рукавички Halvren Touch"),
        L(
            "Warm lined gloves that work with touchscreens",
            "Ciepłe rękawiczki z podszewką, działające z ekranami dotykowymi",
            "Теплі рукавички на підкладці, що працюють із сенсорними екранами",
        ),
        "1190", 58, "StyleLab",
        {
            "material": L("Genuine leather, wool lining", "Skóra naturalna, wełniana podszewka", "Натуральна шкіра, вовняна підкладка"),
            "sizes": "S–XL",
            "season": WINTER,
        },
    ),
    # --- Clothing ---
    P(
        "clothing",
        L("Fennro Trail fleece jacket", "Bluza polarowa Fennro Trail", "Флісова кофта Fennro Trail"),
        L(
            "Warm fleece with a high collar for hikes and chilly evenings",
            "Ciepły polar z wysokim kołnierzem na wędrówki i chłodne wieczory",
            "Тепла фліска з високим коміром для походів і прохолодних вечорів",
        ),
        "1690", 60, "Northtrail",
        {
            "material": L("Polyester fleece", "Polar poliestrowy", "Поліестеровий фліс"),
            "fit": REGULAR,
            "sizes": "XS–XXL",
            "season": L("Autumn–winter", "Jesień–zima", "Осінь–зима"),
        },
    ),
    P(
        "clothing",
        L("Stridon Move joggers", "Spodnie dresowe Stridon Move", "Спортивні штани Stridon Move"),
        L(
            "Soft joggers with zip pockets for training and rest days",
            "Miękkie spodnie z kieszeniami na zamek, na trening i na luz",
            "М'які штани з кишенями на блискавці для тренувань і відпочинку",
        ),
        "1290", 59, "SportZone",
        {
            "material": L("Cotton, polyester", "Bawełna, poliester", "Бавовна, поліестер"),
            "fit": L("Tapered", "Zwężany", "Звужений"),
            "sizes": "XS–XXL",
        },
    ),
    P(
        "clothing",
        L("Halvren linen shirt", "Lniana koszula Halvren", "Лляна сорочка Halvren"),
        L(
            "Breathable linen shirt for hot days and holidays",
            "Przewiewna lniana koszula na upały i wakacje",
            "Легка лляна сорочка для спекотних днів і відпустки",
        ),
        "1790", 61, "StyleLab",
        {
            "material": L("Linen", "Len", "Льон"),
            "fit": REGULAR,
            "sizes": "S–XXL",
            "season": L("Summer", "Lato", "Літо"),
        },
    ),
    P(
        "clothing",
        L("Kalmo Cosy flannel pyjamas", "Flanelowa piżama Kalmo Cosy", "Фланелева піжама Kalmo Cosy"),
        L(
            "Checked flannel pyjamas for long winter evenings",
            "Flanelowa piżama w kratę na długie zimowe wieczory",
            "Фланелева піжама в клітинку для довгих зимових вечорів",
        ),
        "1390", 57, "HomeNest",
        {
            "material": L("Cotton flannel", "Flanela bawełniana", "Бавовняна фланель"),
            "fit": REGULAR,
            "sizes": "XS–XL",
            "season": WINTER,
        },
    ),
    # Running shoes (same codes as "Кросівки для бігу")
    P(
        "clothing",
        L("Myrrin Street sneakers", "Sneakersy Myrrin Street", "Кросівки Myrrin Street"),
        L(
            "Everyday sneakers with a soft sole for long walks around town",
            "Codzienne sneakersy z miękką podeszwą na długie spacery po mieście",
            "Кросівки на щодень з м'якою підошвою для довгих прогулянок містом",
        ),
        "3290", 65, "Glowberry",
        {
            "upper_material": L("Suede and mesh", "Zamsz i siateczka", "Замша та сітка"),
            "cushioning": L("Light", "Lekka", "Легка"),
            "drop_mm": "8",
            "weight_g": "310",
        },
    ),
    # --- Home ---
    # Coffee machines (same codes as "Кавоварка Brennic Barista")
    P(
        "home",
        L("Mireo Drip coffee maker", "Ekspres przelewowy Mireo Drip", "Крапельна кавоварка Mireo Drip"),
        L(
            "Filter coffee for the whole family, ready when you wake up",
            "Kawa przelewowa dla całej rodziny, gotowa, gdy się obudzisz",
            "Фільтр-кава для всієї родини, готова, щойно ви прокинетесь",
        ),
        "2290", 67, "HomeNest",
        {
            "power_w": "900",
            "volume_l": "1.25",
            "modes": L("Timer, keep warm", "Timer, podgrzewanie", "Таймер, підігрів"),
            "material": L("Plastic, glass jug", "Tworzywo sztuczne, szklany dzbanek", "Пластик, скляна колба"),
        },
    ),
    P(
        "home",
        L("Mokkari Pod capsule coffee machine", "Ekspres kapsułkowy Mokkari Pod", "Капсульна кавоварка Mokkari Pod"),
        L(
            "Small capsule machine: a cup of espresso at the push of a button",
            "Mały ekspres na kapsułki: filiżanka espresso jednym przyciskiem",
            "Невелика капсульна кавоварка: чашка еспресо одним натисканням",
        ),
        "3490", 70, "StyleLab",
        {
            "power_w": "1450",
            "volume_l": "0.8",
            "modes": L("Espresso, lungo", "Espresso, lungo", "Еспресо, лунго"),
            "material": PLASTIC,
        },
    ),
    P(
        "home",
        L("Brennic Aroma automatic coffee machine", "Ekspres automatyczny Brennic Aroma", "Автоматична кавомашина Brennic Aroma"),
        L(
            "Grinds the beans and makes cappuccino by itself, one touch",
            "Sam miele ziarna i przygotowuje cappuccino jednym dotknięciem",
            "Сама меле зерна й готує капучино одним дотиком",
        ),
        "21900", 78, "TechHub",
        {
            "power_w": "1500",
            "volume_l": "1.8",
            "modes": L("Espresso, cappuccino, latte, hot water", "Espresso, cappuccino, latte, gorąca woda", "Еспресо, капучино, лате, гаряча вода"),
            "material": STEEL,
        },
    ),
    P(
        "home",
        L("Brennic Chef knife set, 5 pieces", "Zestaw noży Brennic Chef, 5 szt.", "Набір ножів Brennic Chef, 5 шт."),
        L(
            "Sharp kitchen knives in a wooden block",
            "Ostre noże kuchenne w drewnianym bloku",
            "Гострі кухонні ножі в дерев'яній підставці",
        ),
        "1890", 60, "HomeNest",
        {
            "pieces": "5",
            "material": L("Stainless steel, wooden block", "Stal nierdzewna, drewniany blok", "Нержавна сталь, дерев'яна підставка"),
            "weight_g": "1600",
        },
    ),
    P(
        "home",
        L("Mireo Clean S robot vacuum", "Robot sprzątający Mireo Clean S", "Робот-пилосос Mireo Clean S"),
        L(
            "Robot vacuum that cleans and mops on a schedule from the app",
            "Robot, który odkurza i myje podłogi według harmonogramu z aplikacji",
            "Робот-пилосос, що прибирає й миє підлогу за розкладом із застосунку",
        ),
        "9900", 75, "TechHub",
        {
            "battery_hours": "2",
            "power_w": "40",
            "volume_ml": "450",
            "modes": L("3 suction levels, mopping", "3 poziomy ssania, mopowanie", "3 рівні всмоктування, вологе прибирання"),
        },
    ),
    # --- Sports & Outdoors ---
    P(
        "sport-outdoor",
        L("Peakmar 12 kg kettlebell", "Kettlebell Peakmar 12 kg", "Гиря Peakmar 12 кг"),
        L(
            "Cast iron kettlebell with a wide, comfortable handle",
            "Żeliwny kettlebell z szerokim, wygodnym uchwytem",
            "Чавунна гиря із широкою зручною ручкою",
        ),
        "1290", 66, "SportZone",
        {
            "weight_kg": "12",
            "material": L("Cast iron", "Żeliwo", "Чавун"),
            "diameter_cm": "20",
        },
    ),
    P(
        "sport-outdoor",
        L("Corvan Lite sleeping pad", "Karimata Corvan Lite", "Каремат Corvan Lite"),
        L(
            "Light foam pad that keeps the cold ground away",
            "Lekka karimata z pianki, która izoluje od zimnej ziemi",
            "Легкий каремат, що захищає від холодної землі",
        ),
        "590", 58, "Northtrail",
        {
            "thickness_mm": "10",
            "dimensions_cm": "180 × 55",
            "material": L("Closed-cell foam", "Pianka zamkniętokomórkowa", "Пінка із закритими порами"),
            "weight_g": "290",
        },
    ),
    P(
        "sport-outdoor",
        L("Kestro Beam headlamp", "Latarka czołowa Kestro Beam", "Налобний ліхтарик Kestro Beam"),
        L(
            "Bright rechargeable headlamp with a red night mode",
            "Jasna latarka czołowa z akumulatorem i czerwonym trybem nocnym",
            "Яскравий налобний ліхтарик з акумулятором і червоним нічним режимом",
        ),
        "790", 60, "Northtrail",
        {
            "brightness_lm": "400",
            "battery_hours": "8",
            "water_resistance": "IPX6",
            "weight_g": "85",
        },
    ),
    P(
        "sport-outdoor",
        L("Arvex Duo badminton set", "Zestaw do badmintona Arvex Duo", "Набір для бадмінтону Arvex Duo"),
        L(
            "Two rackets and three shuttlecocks in a carry bag",
            "Dwie rakietki i trzy lotki w pokrowcu",
            "Дві ракетки й три воланчики в чохлі",
        ),
        "990", 57, "SportZone",
        {
            "pieces": L("2 rackets, 3 shuttlecocks", "2 rakietki, 3 lotki", "2 ракетки, 3 воланчики"),
            "material": L("Aluminium", "Aluminium", "Алюміній"),
            "weight_g": "95",
        },
    ),
    P(
        "sport-outdoor",
        L("Arvex Glide city scooter", "Hulajnoga miejska Arvex Glide", "Міський самокат Arvex Glide"),
        L(
            "Folding scooter with big wheels for daily rides to work",
            "Składana hulajnoga z dużymi kołami na codzienne dojazdy do pracy",
            "Складаний самокат із великими колесами для щоденних поїздок на роботу",
        ),
        "4900", 71, "SportZone",
        {
            "max_load_kg": "100",
            "weight_kg": "4.8",
            "diameter_cm": "20",
        },
    ),
    # --- Beauty & Health ---
    P(
        "beauty-health",
        L("Velisse Glow vitamin C serum", "Serum z witaminą C Velisse Glow", "Сироватка з вітаміном C Velisse Glow"),
        L(
            "Light serum for an even, radiant complexion",
            "Lekkie serum dla wyrównanego, promiennego kolorytu",
            "Легка сироватка для рівного та сяйливого тону шкіри",
        ),
        "790", 56, "Glowberry",
        {
            "volume_ml": "30",
            "skin_type": ALL_SKIN,
            "ingredients": L("Vitamin C, niacinamide", "Witamina C, niacynamid", "Вітамін C, ніацинамід"),
        },
    ),
    P(
        "beauty-health",
        L("Morvia Berry lip balm", "Balsam do ust Morvia Berry", "Бальзам для губ Morvia Berry"),
        L(
            "Caring lip balm with a light berry tint",
            "Pielęgnujący balsam do ust z delikatnym jagodowym odcieniem",
            "Доглядовий бальзам для губ із легким ягідним відтінком",
        ),
        "190", 44, "Glowberry",
        {
            "spf": "15",
            "scent": L("Berries", "Owoce leśne", "Ягоди"),
            "weight_g": "5",
        },
    ),
    P(
        "beauty-health",
        L("Mireo Curl hair curler", "Lokówka Mireo Curl", "Плойка Mireo Curl"),
        L(
            "Ceramic curling iron for soft waves in minutes",
            "Ceramiczna lokówka do miękkich fal w kilka minut",
            "Керамічна плойка для м'яких хвиль за кілька хвилин",
        ),
        "1490", 64, "TechHub",
        {
            "power_w": "55",
            "diameter_cm": "2.5",
            "modes": L("5 temperatures", "5 temperatur", "5 температур"),
            "weight_g": "350",
        },
    ),
    P(
        "beauty-health",
        L("Dovra Relax neck massager", "Masażer karku Dovra Relax", "Масажер для шиї Dovra Relax"),
        L(
            "Cordless neck massager with gentle warmth",
            "Bezprzewodowy masażer karku z delikatnym ogrzewaniem",
            "Бездротовий масажер для шиї з легким прогрівом",
        ),
        "2190", 68, "PixelPort",
        {
            "modes": L("3 modes, warmth", "3 tryby, ogrzewanie", "3 режими, прогрів"),
            "battery_hours": "2",
            "weight_g": "380",
        },
    ),
    P(
        "beauty-health",
        L("Amberlune Blanc eau de parfum", "Woda perfumowana Amberlune Blanc", "Парфумована вода Amberlune Blanc"),
        L(
            "Fresh white flowers and musk for every day",
            "Świeże białe kwiaty i piżmo na co dzień",
            "Свіжі білі квіти й мускус на щодень",
        ),
        "3400", 62, "Glowberry",
        {
            "volume_ml": "50",
            "scent": L("White flowers, musk", "Białe kwiaty, piżmo", "Білі квіти, мускус"),
            "season": L("Spring–summer", "Wiosna–lato", "Весна–літо"),
        },
    ),
    # --- Books & Games ---
    P(
        "books-games",
        L("A Garden Above the Sea, a novel", "Powieść „Ogród nad morzem”", "Роман «Сад над морем»"),
        L(
            "A family story told over three summers by the sea",
            "Rodzinna historia opowiedziana przez trzy lata nad morzem",
            "Сімейна історія, розказана протягом трьох літ біля моря",
        ),
        "410", 63, "PageTurn",
        {
            "author": L("Larysa Morenko", "Larysa Morenko", "Лариса Моренко"),
            "pages": "320",
            "cover": HARDCOVER,
            "language": UKRAINIAN,
        },
    ),
    P(
        "books-games",
        L("Northern Lights, a graphic novel", "Powieść graficzna „Zorza polarna”", "Графічний роман «Північне сяйво»"),
        L(
            "A richly illustrated adventure in the far North",
            "Bogato ilustrowana przygoda na dalekiej Północy",
            "Яскраво ілюстрована пригода на далекій Півночі",
        ),
        "690", 60, "PageTurn",
        {
            "author": L("Denys Kalyna", "Denys Kałyna", "Денис Калина"),
            "pages": "176",
            "cover": HARDCOVER,
            "language": UKRAINIAN,
        },
    ),
    P(
        "books-games",
        L("Space Farmers board game", "Gra planszowa „Kosmiczni farmerzy”", "Настільна гра «Космічні фермери»"),
        L(
            "Grow crops on distant planets and trade them for rockets",
            "Uprawiaj rośliny na odległych planetach i wymieniaj je na rakiety",
            "Вирощуйте врожай на далеких планетах і обмінюйте його на ракети",
        ),
        "1490", 60, "PageTurn",
        {
            "players": "2–5",
            "age_min": "10+",
            "play_time_min": "45",
            "language": GAME_LANGUAGES,
        },
    ),
    P(
        "books-games",
        L("Inkora A4 sketchbook", "Szkicownik Inkora A4", "Скетчбук Inkora A4"),
        L(
            "Thick paper for pencils, markers and watercolour",
            "Gruby papier do ołówków, markerów i akwareli",
            "Щільний папір для олівців, маркерів і акварелі",
        ),
        "320", 56, "PageTurn",
        {
            "pages": "100",
            "cover": PAPERBACK,
            "dimensions_cm": "21 × 29.7",
        },
    ),
    P(
        "books-games",
        L("Vexo Echo gaming headset", "Słuchawki gamingowe Vexo Echo", "Ігрова гарнітура Vexo Echo"),
        L(
            "Comfortable headset with a clear microphone for long games",
            "Wygodne słuchawki z wyraźnym mikrofonem na długie rozgrywki",
            "Зручна гарнітура з чітким мікрофоном для довгих ігор",
        ),
        "2490", 69, "TechHub",
        {
            "connection": L("USB, 3.5 mm jack", "USB, gniazdo 3,5 mm", "USB, роз'єм 3,5 мм"),
            "compatibility": L("PC, consoles, phones", "PC, konsole, telefony", "ПК, консолі, смартфони"),
            "weight_g": "290",
        },
    ),
    # --- Kids & Toys ---
    # Construction sets: one common set of codes
    P(
        "kids-toys",
        L("Konstro City building set, 520 pieces", "Klocki Konstro City, 520 elementów", "Конструктор Konstro City, 520 деталей"),
        L(
            "Build a small town with a bakery, a tram and a fire station",
            "Zbuduj miasteczko z piekarnią, tramwajem i remizą",
            "Збудуйте містечко з пекарнею, трамваєм і пожежною частиною",
        ),
        "1490", 63, "LittleLoft",
        {
            "pieces": "520",
            "age_min": "6+",
            "material": PLASTIC,
        },
    ),
    P(
        "kids-toys",
        L("Konstro Space Base building set, 900 pieces", "Klocki Konstro Space Base, 900 elementów", "Конструктор Konstro Space Base, 900 деталей"),
        L(
            "A moon base with a rover, a launch pad and four astronauts",
            "Baza księżycowa z łazikiem, wyrzutnią i czterema astronautami",
            "Місячна база з ровером, стартовим майданчиком і чотирма астронавтами",
        ),
        "2890", 67, "PageTurn",
        {
            "pieces": "900",
            "age_min": "8+",
            "material": PLASTIC,
        },
    ),
    P(
        "kids-toys",
        L("Magnelo magnetic tiles, 64 pieces", "Klocki magnetyczne Magnelo, 64 elementy", "Магнітний конструктор Magnelo, 64 деталі"),
        L(
            "Colourful magnetic tiles for towers, houses and first shapes",
            "Kolorowe klocki magnetyczne do wież, domków i pierwszych kształtów",
            "Кольорові магнітні деталі для веж, будиночків і перших фігур",
        ),
        "1190", 60, "LittleLoft",
        {
            "pieces": "64",
            "age_min": "3+",
            "material": PLASTIC,
        },
    ),
    P(
        "kids-toys",
        L("Mo the Bear plush toy, 40 cm", "Pluszowy miś Mo, 40 cm", "М'яка іграшка «Ведмедик Мо», 40 см"),
        L(
            "Soft teddy bear that is safe from the very first days",
            "Miękki miś, bezpieczny od pierwszych dni",
            "М'який ведмедик, безпечний із перших днів",
        ),
        "590", 55, "LittleLoft",
        {
            "dimensions_cm": "40",
            "material": PLUSH,
            "age_min": "0+",
        },
    ),
    P(
        "kids-toys",
        L("Turbix Rally remote control car", "Samochód zdalnie sterowany Turbix Rally", "Радіокерована машинка Turbix Rally"),
        L(
            "Fast off-road car with big wheels and a rechargeable battery",
            "Szybkie auto terenowe z dużymi kołami i akumulatorem",
            "Швидка позашляхова машинка з великими колесами й акумулятором",
        ),
        "1890", 68, "TechHub",
        {
            "power_source": USB_BATTERY,
            "speeds": "2",
            "age_min": "8+",
            "dimensions_cm": "32 × 20 × 12",
        },
    ),
    P(
        "kids-toys",
        L("Arvex Mini kids' scooter", "Hulajnoga dziecięca Arvex Mini", "Дитячий самокат Arvex Mini"),
        L(
            "Three-wheel scooter with light-up wheels for the first rides",
            "Trójkołowa hulajnoga ze świecącymi kółkami na pierwsze przejażdżki",
            "Триколісний самокат зі світними колесами для перших поїздок",
        ),
        "1690", 64, "SportZone",
        {
            "age_min": "3+",
            "max_load_kg": "50",
            "weight_kg": "3.1",
        },
    ),
    P(
        "kids-toys",
        L("Woodlo wooden doll's house", "Drewniany domek dla lalek Woodlo", "Дерев'яний ляльковий будиночок Woodlo"),
        L(
            "Three-storey house with furniture for imaginative play",
            "Trzypiętrowy domek z mebelkami do zabaw w wyobraźnię",
            "Триповерховий будиночок із меблями для ігор із фантазією",
        ),
        "3490", 62, "LittleLoft",
        {
            "dimensions_cm": "60 × 30 × 75",
            "material": WOOD,
            "pieces": "18",
            "age_min": "3+",
        },
    ),
    P(
        "kids-toys",
        L("Inkora Kids LCD drawing tablet", "Tablet do rysowania Inkora Kids", "Дитячий планшет для малювання Inkora Kids"),
        L(
            "Draw, wipe with one button, draw again: no paper needed",
            "Rysuj, zmaż jednym przyciskiem, rysuj od nowa: bez papieru",
            "Малюйте, стирайте однією кнопкою і малюйте знову: папір не потрібен",
        ),
        "390", 57, "PageTurn",
        {
            "screen": "8.5\"",
            "power_source": L("CR2025 battery", "Bateria CR2025", "Батарейка CR2025"),
            "age_min": "3+",
        },
    ),
    P(
        "kids-toys",
        L("Sciora young chemist kit, 30 experiments", "Zestaw młodego chemika Sciora, 30 doświadczeń", "Набір юного хіміка Sciora, 30 дослідів"),
        L(
            "Safe home experiments with crystals, colours and bubbles",
            "Bezpieczne domowe doświadczenia z kryształami, kolorami i bąbelkami",
            "Безпечні домашні досліди з кристалами, кольорами та бульбашками",
        ),
        "990", 58, "PageTurn",
        {
            "pieces": "45",
            "age_min": "8+",
            "language": GAME_LANGUAGES,
        },
    ),
    P(
        "kids-toys",
        L("Taluma Mini kids' backpack", "Plecak dziecięcy Taluma Mini", "Дитячий рюкзак Taluma Mini"),
        L(
            "Light backpack with reflective strips for kindergarten and walks",
            "Lekki plecak z odblaskami do przedszkola i na spacery",
            "Легкий рюкзак зі світловідбивними смужками для садочка й прогулянок",
        ),
        "790", 57, "LittleLoft",
        {
            "volume_l": "8",
            "material": L("Polyester", "Poliester", "Поліестер"),
            "weight_g": "250",
        },
    ),
    # --- Pet Supplies ---
    # Dry cat food: one common set of codes; pet food has a thin margin
    P(
        "pets",
        L("Pawvera Adult dry cat food, 2 kg", "Sucha karma dla kotów Pawvera Adult, 2 kg", "Сухий корм для котів Pawvera Adult, 2 кг"),
        L(
            "Complete food for adult cats with chicken",
            "Pełnoporcjowa karma dla dorosłych kotów z kurczakiem",
            "Повнораціонний корм для дорослих котів із куркою",
        ),
        "590", 86, "Purrfield",
        {
            "pet_type": CATS,
            "flavour": L("Chicken", "Kurczak", "Курка"),
            "weight_kg": "2",
        },
    ),
    P(
        "pets",
        L("Tailbrook Indoor dry cat food, 1.5 kg", "Sucha karma dla kotów Tailbrook Indoor, 1,5 kg", "Сухий корм для котів Tailbrook Indoor, 1,5 кг"),
        L(
            "Food for cats that live indoors, with turkey",
            "Karma dla kotów niewychodzących, z indykiem",
            "Корм для котів, які живуть у квартирі, з індичкою",
        ),
        "690", 85, "HomeNest",
        {
            "pet_type": CATS,
            "flavour": L("Turkey", "Indyk", "Індичка"),
            "weight_kg": "1.5",
        },
    ),
    P(
        "pets",
        L("Catlune Grain Free dry cat food, 2 kg", "Sucha karma dla kotów Catlune Grain Free, 2 kg", "Сухий корм для котів Catlune Grain Free, 2 кг"),
        L(
            "Grain-free recipe with salmon for sensitive cats",
            "Bezzbożowa receptura z łososiem dla wrażliwych kotów",
            "Беззерновий рецепт із лососем для чутливих котів",
        ),
        "990", 80, "Purrfield",
        {
            "pet_type": CATS,
            "flavour": L("Salmon", "Łosoś", "Лосось"),
            "weight_kg": "2",
        },
    ),
    P(
        "pets",
        L("Pawvera Medium dry dog food, 3 kg", "Sucha karma dla psów Pawvera Medium, 3 kg", "Сухий корм для собак Pawvera Medium, 3 кг"),
        L(
            "Complete food for medium-sized dogs with lamb and rice",
            "Pełnoporcjowa karma dla psów średnich ras z jagnięciną i ryżem",
            "Повнораціонний корм для собак середніх порід із ягням і рисом",
        ),
        "790", 88, "Purrfield",
        {
            "pet_type": DOGS,
            "flavour": L("Lamb and rice", "Jagnięcina i ryż", "Ягня й рис"),
            "weight_kg": "3",
        },
    ),
    P(
        "pets",
        L("Tailbrook Tower cat tree", "Drapak Tailbrook Tower", "Дряпка-будиночок Tailbrook Tower"),
        L(
            "Tall cat tree with a house, two shelves and sisal posts",
            "Wysoki drapak z domkiem, dwiema półkami i słupkami z sizalu",
            "Висока дряпка з будиночком, двома поличками й сизалевими стовпчиками",
        ),
        "2490", 63, "Purrfield",
        {
            "dimensions_cm": "50 × 50 × 120",
            "material": L("Sisal, plush", "Sizal, plusz", "Сизаль, плюш"),
            "max_load_kg": "12",
        },
    ),
    P(
        "pets",
        L("Kalmo Pet dog bed, M", "Legowisko dla psa Kalmo Pet, M", "Лежанка для собак Kalmo Pet, M"),
        L(
            "Soft bed with raised sides and a washable cover",
            "Miękkie legowisko z wysokimi bokami i zdejmowanym pokrowcem do prania",
            "М'яка лежанка з бортиками та знімним чохлом, який можна прати",
        ),
        "1190", 61, "HomeNest",
        {
            "pet_type": DOGS,
            "dimensions_cm": "70 × 55",
            "material": L("Microfleece", "Mikropolar", "Мікрофліс"),
        },
    ),
    P(
        "pets",
        L("Kestro Flex retractable leash, 5 m", "Smycz automatyczna Kestro Flex, 5 m", "Повідець-рулетка Kestro Flex, 5 м"),
        L(
            "Retractable leash with a one-hand brake and a reflective tape",
            "Smycz automatyczna z hamulcem na jeden palec i taśmą odblaskową",
            "Повідець-рулетка з гальмом під один палець і світловідбивною стрічкою",
        ),
        "690", 59, "Northtrail",
        {
            "pet_type": DOGS,
            "length_m": "5",
            "max_load_kg": "25",
        },
    ),
    P(
        "pets",
        L("Mireo Feed automatic pet feeder", "Automatyczny karmnik Mireo Feed", "Автоматична годівниця Mireo Feed"),
        L(
            "Feeds your pet on time, even when you are away",
            "Karmi pupila o czasie, nawet gdy nie ma cię w domu",
            "Годує улюбленця вчасно, навіть коли вас немає вдома",
        ),
        "2890", 70, "TechHub",
        {
            "pet_type": CATS_AND_DOGS,
            "volume_l": "4",
            "modes": L("Up to 6 meals a day, voice message", "Do 6 posiłków dziennie, nagranie głosu", "До 6 годувань на день, голосове повідомлення"),
        },
    ),
    P(
        "pets",
        L("Catlune Play cat toy set, 6 pieces", "Zestaw zabawek dla kota Catlune Play, 6 szt.", "Набір іграшок для котів Catlune Play, 6 шт."),
        L(
            "Mice, balls and a feather teaser for active play",
            "Myszki, piłeczki i wędka z piórkiem do aktywnej zabawy",
            "Мишки, м'ячики й вудка з пір'ячком для активної гри",
        ),
        "290", 42, "Purrfield",
        {
            "pet_type": CATS,
            "pieces": "6",
            "material": L("Felt, feathers, plastic", "Filc, pióra, tworzywo", "Фетр, пір'я, пластик"),
        },
    ),
    P(
        "pets",
        L("Tailbrook Trip pet carrier", "Transporter dla zwierząt Tailbrook Trip", "Переноска для тварин Tailbrook Trip"),
        L(
            "Ventilated soft carrier for trips to the vet and travel",
            "Przewiewny miękki transporter na wizyty u weterynarza i podróże",
            "Провітрювана м'яка переноска для поїздок до ветеринара й подорожей",
        ),
        "1490", 62, "Purrfield",
        {
            "pet_type": CATS_AND_DOGS,
            "dimensions_cm": "45 × 30 × 30",
            "max_load_kg": "8",
        },
    ),
]
