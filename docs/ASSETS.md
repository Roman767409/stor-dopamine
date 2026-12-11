# Фото від дизайнерки → місця на сайті

Усі файли вже оброблені для сайту: WebP, потрібний розмір, прозорий фон (крім двох темних варіантів, у яких фон навмисно темний). Покласти папку `images/` у `frontend/public/images/`, тоді шлях у коді: `/images/home/...`.

Зіставлення зроблено за назвами шарів у Figma (файли дизайнерки мають ті самі імена, що й шари).

## Головна (Figma: `home — light glass` / `home — dark glass`)

| Файл | Розмір | Шар у Figma | Де на сайті |
|---|---|---|---|
| `home/hero-cart-light.webp` | 603×571, прозорий | Hero / image | Права картка героя «Save up to 30%…», світла й зимова тема |
| `home/hero-cart-dark.webp` | 1100×619, темний фон `#07060E` | Hero / image (dark) | Та сама картка в темній темі, `object-fit: cover` |
| `home/promo-crave-pasta.webp` | 1000×979, прозорий | Promo / left → Image clip | Ліва промо-картка «Crave it? Cart it.»: тарілка вгорі, обрізана краєм картки (видно приблизно верхню половину, як у макеті) |
| `home/promo-pick-flowers-light.webp` | 891×900, прозорий | Promo / right → Image clip | Права промо-картка «Pick it? Pack it.», світла й зимова тема |
| `home/promo-pick-flowers-dark.webp` | 881×900, чорний фон | Promo / right (dark) | Та сама картка в темній темі |
| `home/winter-baubles.webp` | 615×1000, прозорий | New year / image → Image clip | Права картка «Winter drop» / «Holiday drop»: кульки звисають згори |

## Популярні категорії (Figma: `Featured Categories → Category / …`)

У макеті категорії-приклади (Asian food, Drinks, Clothes, Home decor, Sweets, Shoes), а в нас 10 своїх. Тому фото ставимо лише туди, де є відповідна категорія; решта — як зараз, з іконкою.

| Файл | Категорія в макеті | Наша категорія |
|---|---|---|
| `categories/clothes-sweater.webp` | Clothes | **Одяг** |
| `categories/home-aloe.webp` | Home decor | **Дім** |
| `categories/shoes-heels.webp` | Shoes | **Аксесуари** (найближча; або Одяг, якщо светр перенести) |
| `categories/drinks-iced-coffee.webp` | Drinks | немає відповідної — запасне |
| `categories/food-ramen.webp` | Asian food | немає відповідної — запасне |
| `categories/sweets-cookies.webp` | Sweets | немає відповідної — запасне |

## Вхід і реєстрація

| Файл | Де |
|---|---|
| `auth/auth-gradient-dark.webp` (1400×933) | Ліва частина картки входу/реєстрації в **темній** темі (`object-fit: cover`). У світлій і зимовій лишається наявний CSS-градієнт (окремого файлу для них немає) |

## Запасні (не використовуються в макеті головної)

`extra/coffee-latte-pair.webp`, `extra/iced-latte.webp`, `extra/flower-trays.webp` — можна використати пізніше (About, порожні стани, банери). Перенесені в `docs/design/extra/`, щоб не потрапляти в збірку, поки не використовуються. Коли знадобляться, файл повертається в `frontend/public/images/`.

## Не потрібно

- `Start Now.png` — це експорт кнопки; на сайті кнопка вже зроблена кодом (желейна кнопка), картинка не потрібна.
- Дублікати (паста, кульки, светр, холодна кава у JPG) — замінені чистішими версіями з PSD.

## Ліцензії

Назви файлів дизайнерки вказують на джерела: Freepik (id-файли й PSD), Vecteezy (`vecteezy_…`), Magnific (`magnific_…`), Gemini (`Gemini_Generated_Image…`). Безкоштовні ліцензії Freepik і Vecteezy зазвичай вимагають підпису автора. Уточни в дизайнерки джерела й ліцензії та заповни `docs/IMAGE_CREDITS.md`.
