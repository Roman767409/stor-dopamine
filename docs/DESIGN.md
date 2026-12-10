# DopamineStore — перенесення дизайну з Figma («Dofme»)

Цей документ і папка `screens/` — усе, що потрібно, щоб перенести дизайн з Figma-файлу «Dofme» на сайт.
Джерело: https://www.figma.com/design/k3GMyVb2MvGHFD0zva7d0B/Dofme (доступ лише на перегляд, Dev Mode закритий).
Значення кольорів і шрифтів нижче зчитані напряму з властивостей елементів у Figma (назви змінних + HEX).

> Мова: пояснення українською, назви токенів і код англійською, як у проєкті.

---

## 1. Як користуватися пакетом

1. Скопіюй папку `dofme-design` у проєкт як `docs/design/` (тобто `docs/design/DESIGN.md`, `docs/design/tokens.css`, `docs/design/screens/*.jpg`).
2. Помічник читає `DESIGN.md`, підключає `tokens.css` і дивиться скриншоти з `screens/` (він уміє відкривати зображення).
3. Переносимо етапами D1 → D6 (розділ 9). Після кожного етапу — перевірка в браузері й коміт.
4. Скриншоти — це довідка для композиції. Точні числа (розміри, відступи, кольори, шрифти) беремо з цього документа, а не «на око» зі скриншота.

---

## 2. Карта екранів → сторінки сайту

| Скриншот | Сторінка сайту |
|---|---|
| 01, 02 | Головна (`/`), світла і темна |
| 03–08 | Магазин `/shop`: звичайний, темний, фільтри згорнуті, завантаження (скелетони), сортування відкрите, зимова тема |
| 09, 10 | Сторінка товару, тост «Added to cart» |
| 11 | Меню мови в шапці (English / Polski / Українська) |
| 12–15 | Кошик, Checkout (доставка), Checkout з помилками, «Order placed» |
| 16, 17 | Обране, порожнє обране |
| 18, 19 | Порівняння, порожнє порівняння |
| 20 | About us |
| 21–25 | Вхід, пароль показано, помилки входу, реєстрація, помилки реєстрації |
| 26, 27 | Профіль, меню профілю (з перемикачем теми Light / Dark) |
| 28 | Savings dashboard (дашборд заощаджень) |
| 29, 30 | Мої замовлення, деталі замовлення |
| 31–33 | Трекінг: порожній, результат, помилка |
| 34–39 | Адмін: товари, фільтр статусу, форма товару, список категорій (світлий і темний), помилки форми |
| 40–42 | Адмін: журнал дій, фільтр типу дії, помилка дат |
| 43, 44 | Адмін: аналітика — **СТАРА** версія (див. розділ 8) |
| 45–51 | Extras: світла, темна, тестова оплата, помилки оплати, перегляд реклами, нагорода, зимова тема активна |
| 52–54 | Чат DopaBot: відкритий (світлий, темний), «повідомлення задовге» |
| 55 | 404 |
| 56, 57 | **Component states** — аркуш усіх станів компонентів (hover / pressed / focus / disabled, інпути, чекбокси, картка товару, скелетони, тости). Головна довідка для компонентів |
| 58 | Dev handoff (текст наведено повністю в розділі 10) |

Темні версії є в Figma для всіх екранів; у пакеті — основні (02, 04, 38, 44, 46, 53, 57). Решта темних екранів виглядає так само, лише з темними токенами.

Корисні node-id у Figma (якщо колись буде Dev Mode / MCP): home light `552-50`, home dark `536-50`, shop light `574-137`, shop dark `572-137`, register light `574-74`, shop filters collapsed light `695-298`, component states light `712-415`, dark `712-72`, extras winter `714-463`, extras light `694-268`, chat light `624-1314`, admin analytics light `624-1253`.

---

## 3. Шрифти й типографіка

- **Заголовки й ціни:** **Unbounded** (`font/heading`).
- **Текст і інтерфейс:** **Nunito** (`font/body`).
- Обидва шрифти з Google Fonts (ліцензія OFL), підтримують латиницю з польськими знаками й кирилицю.
- Колір: `text/primary` для заголовків і значень, `text/secondary` для підписів і пояснень, `accent/default` для цін і акцентів.

Текстові стилі (розмір / міжрядковий інтервал, px). Шрифт: Display, Heading, Price → Unbounded; решта → Nunito.

| Стиль | Розмір / LH | Вага | Де |
|---|---|---|---|
| Display/Hero | 48 / 58 | 700 | Герой головної |
| Display/Section | 40 / 48 | 700 | Великі заголовки блоків |
| Display/404 | 120 / 120 | 700 | 404 |
| Heading/H1 | 36 / 44 | 700 | Заголовок сторінки (Cart, Extras…) |
| Heading/H2 | 28 / 36 | 700 | Великі ціни в картках Extras, заголовки секцій |
| Heading/H3 | 22 / 28 | 700 | Заголовки карток |
| Heading/H4 | 20 / 28 | 700 | |
| Heading/Modal | 24 / 30 | 700 | Заголовок модального вікна |
| Price/M | 18 / 24 | 600 | Ціна в картці товару |
| Body/L | 16 / 24 | 400 | Основний текст |
| Body/M | 15 / 22 | 400 | |
| Body/S | 14 / 20 | 400 | |
| Body/Input | 16 / 22 | 400 | Значення в полях |
| Body/M Compact | 15 / 20 | 400 | |
| Label/L | 16 / 22 | | |
| Label/M | 14 / 20 | | Кнопка S |
| Label/S | 13 / 18 | | Підпис поля |
| Label/XS | 12 / 16 | | |
| Label/Emphasis | 15 / 22 | | |
| Label/Title | 18 / 24 | | |
| Label/M SemiBold | 14 / 20 | 600 | |
| Label/Emphasis Bold | 15 / 20 | 700 | |
| Label/Emphasis Bold L | 15 / 22 | 700 | |
| Label/L Relaxed | 16 / 24 | | |
| Label/XL | 17 / 24 | | |
| Label/Medium | 15 / 20 | 500 | |
| Label/S Medium | 14 / 20 | 500 | |
| Label/S SemiBold | 13 / 18 | 600 | |
| Button/L | 20 / 28 | 700 | Кнопка M |
| Button/S | 14 / 28 | 700 | |
| Caption | 13 / 18 | 400 | Хлібні крихти, підказки, помилки під полем |
| Caption/Relaxed | 13 / 20 | 400 | |
| Micro | 12 / 16 | 400 | |

Ваги, яких немає в таблиці, точно не зчитані: брати 400 (Regular), для «Medium» 500, «SemiBold» 600, «Bold» 700.

---

## 4. Кольори (токени)

Три режими колекції «Color»: **Light**, **Dark**, **Winter**. У коді: CSS-змінні на `:root` (Light), `[data-theme="dark"]`, `[data-theme="winter"]`. Готові змінні — у `tokens.css`.

| Токен | Light | Dark | Winter |
|---|---|---|---|
| `bg/page` | `#FFFBF6` | `#04020E` | `#F3F7FC` |
| `text/primary` | `#1C1838` | `#F5F5F5` | `#14274A` |
| `text/secondary` | `#5E5980` | `#BABAC2` | `#5B6E8F` |
| `accent/default` | `#ED702E` (помаранчевий) | `#9E78FF` (фіолетовий) | `#3A7BD5` (блакитний) |
| `accent/soft` (фон бейджів) | `#ED702E` 14 % * | `#9E78FF` 14 % * | `#3A7BD5` 14 % |
| `border/input` | `#5E5980` 50 % | `#BABAC2` 50 % | `#5B6E8F` 50 % * |
| `state/error` | `#D9443B` | `#D9443B` * | `#D9443B` * |
| `glass/tint` (заливка скла) | `#E58580`, 7 % → 0 % | `#6319BE` → `#19071E`, 5 % → 0 % | світло-блакитний, 7 % → 0 % * |
| `glass/edge` (обвідка скла) | `#1C1838`, градієнт прозорості 16 / 42 / 12 / 8 / 26 % | `#FFFFFF`, градієнт 18 / 41 / 7 / 3 / 23 % | `#14274A`, як у Light * |

\* Значення виведене за аналогією, бо прямо не зчитувалося. Перевірити очима по скриншотах; за потреби уточнити в дизайнерки.

Інші токени з опису дизайнерки (значення не зчитані, підібрати за скриншотом 56/57): `state/error-soft` (світлий червоний фон), `state/success` і `state/success-soft` (зелений — тост «+1 000 DP added»), `state/hover-overlay`, `state/pressed-overlay`, `border/focus` (кільце фокуса, колір акценту), `neutral/soft` (сірий фон скелетонів), `overlay/scrim` (затемнення під модальним вікном).

---

## 5. Скло (glass) — головний прийом стилю

- Панелі, картки, шапка, круглі кнопки-іконки, «пігулки» = **Glass/Surface** (заливка) + **Glass/Edge** (обвідка 1,5 px усередину).
- CSS (з опису дизайнерки): `background: linear-gradient(<glass/tint> 7 % світла / 5 % темна → transparent)`; обвідка = суцільний `glass/edge` + градієнтний оверлей через псевдоелемент з `mask`.
- Фото товарів лежать **під** обвідкою скла: обвідка завжди верхній шар.
- Радіуси: картки й панелі 24, великі картки 32, фото й мініатюри 16, вибраний рядок списку 12, кнопки й чипи — pill (999).

Приклад реалізації обвідки-градієнта:
```css
.glass {
  position: relative;
  background: linear-gradient(180deg, var(--glass-tint) 0%, transparent 100%);
  border-radius: var(--radius-xl);
}
.glass::before {
  content: ""; position: absolute; inset: 0; border-radius: inherit; padding: 1.5px;
  background: var(--glass-edge-gradient);
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor; mask-composite: exclude;
  pointer-events: none;
}
```

---

## 6. Компоненти

### Кнопки
- В одному ряду всі кнопки однакового розміру; відступ 16 (12 для S).
- **L** — 52 px, на всю ширину: **лише** вхід і реєстрація.
- **M** — 50 px, текст Button/L 20 px, padding 32, мінімальна ширина 150 (за замовчуванням).
- **S** — 38 px, текст Label/M 14 px, padding 24 (таблиці, меню, «Add» у картці).
- **Secondary** — Glass/Surface + Glass/Edge, текст `text/primary`.
- **Accent («желейна»)** — три шари: основа (заливка + тіні), «цукор» (верхній шар з легкою текстурою шуму), текст з градієнтом. Light: без обвідки. Dark: з обвідкою Glass/Edge.
  - Light: заливка — лінійний градієнт `#FFD4B5 → #FFCBA6 → #FFD2B2 → #FFF5EE` + радіальний `#FF832A / #FF8E3D 95 % / #FFAB6F 55 % → 0 %` + білий відблиск 75 %; тіні `0 2px 2.3px rgba(0,0,0,.14)` і `0 0 2.8px 1px rgba(240,167,115,.28)`; «цукор» `#FFFFFF` 10 % з тінями `0 2px 4px rgba(0,0,0,.2)` і `#F0A773` 62 %, шум 25 %; текст — градієнт `#352F56 → #A18268`.
  - Winter: те саме, але `#D6E8FF → #C4DCFB → #D1E5FF → #F2F8FF`, радіальний `#3A8EF0 / #4A97F0 / #7DB4F3`, відблиск `#9CC3F0`, текст `#1D3361 → #5F86B8`.
  - Dark: темна скляна кнопка з фіолетовим сяйвом (радіальний `#6319BE → прозорий`) і обвідкою Glass/Edge.
  - Шум «цукру» можна імітувати SVG-фільтром `feTurbulence` або взагалі пропустити — це дрібна деталь.
- Стани (скриншот 56): hover — легке підсвічування, pressed — темніше, focus — кільце `border/focus` 2 px з проміжком 4 px від елемента, disabled — прозорість 40 %, без hover. Кнопка «loading» — спінер усередині.

### Поля вводу
- **Underline** (форми): підпис (Label/S, `text/secondary`) · значення (Body/Input) · лінія 1 px `border/input`.
- **Pill** (пошук, трекінг, тригер випадаючого списку): скляна поверхня, висота 44.
- **Помилка:** підпис і лінія (або обвідка pill) → `state/error`; текст помилки під полем Caption, `state/error`, на 6 px нижче лінії. Поля нижче зсуваються, нічого не перекривається.
- Поле пароля: іконка ока (закрите, поки пароль приховано; відкрите, коли показано).
- Помилка входу показується під полем пароля («Incorrect email or password»), обидві лінії червоні.

### Випадаючі списки й оверлеї
- Меню: скляна поверхня + тінь Overlay S, радіус 16, padding 8, рядки 36 px, Body 15 px. Вибраний рядок = активна «пігулка» (радіус 12, висота 32) + жирний текст.
- Відкривається на 8 px під тригером (для тригерів-іконок — вирівняно праворуч); стрілка повертається на 180°.
- Меню профілю — той самий стиль. Вікно чату — тінь Overlay M. Модальне вікно — тінь Overlay L + затемнення `overlay/scrim`.
- Усі розгорнуті стани зі справжніми пунктами — скриншоти 07, 11, 27, 35, 37, 41.

### Тости
- Скляна поверхня + Overlay S, радіус 16. Праворуч угорі під шапкою, відступ 12 між тостами, ховаються через 4 с; тости-помилки висять, доки їх не закриють. Види: info, success, error (скриншоти 10, 50, 51, 56).

### Завантаження
- Скелетони = `neutral/soft`, той самий радіус, що в реального вмісту; необов'язковий «шимер» — світліша смуга зліва направо за 1,2 с (вимикати при `prefers-reduced-motion`).
- Спінер сторінки/секції — 40 px, колір акценту.

### Картка товару
- Фото (радіус 16) під обвідкою скла; праворуч від назви — іконки порівняння й серця; назва в один рядок з трикрапкою; під назвою категорія; знизу ціна (Price/M, акцент) і кнопка S «Add».
- Стани: default, hover, pressed, focus, sold out (скриншот 56).

### Іконки
- 20 px, товщина лінії 1,5.
- Серце, кошик, користувач = **Flaticon UIcons, regular rounded**. Глобус (мова), ваги (порівняння), чат — власні іконки дизайнерки.
- Власні іконки можна експортувати з Figma як SVG (виділити шар → панель Properties → Export → SVG). Якщо експорт недоступний, використати найближчі за стилем лінійні іконки (наприклад, у тому самому стилі, що вже є в проєкті) — головне товщина 1,5 і заокруглені кінці.
- Активна іконка в шапці. Light: шари акцентної кнопки, без обвідки. Dark: фіолетовий відтінок (`accent/glow`) + Glass/Edge.

---

## 7. Сітка, шапка, футер, чат

- Полотно 1440, колонка вмісту 1200 (x 120–1320), бічні поля 120.
- Відступ сітки 24, між секціями 64.
- **Шапка:** скляна смуга x 104–1336, відступ зверху 11, висота 56. Логотип ліворуч, навігація по центру (Home · Shop · About us · Extras), іконки праворуч.
- Іконки шапки: скляні кола 36 px, відступ 12. Порядок: мова · обране · порівняння · кошик · профіль. Біля кошика/обраного — лічильник (бейдж 24).
- «Пігулка» навігації підсвічує лише Home / Shop / About us / Extras. Кошик, checkout, order placed → підсвічена іконка кошика; обране → серце; порівняння → ваги; акаунт і адмінка → іконка профілю.
- **Заголовок сторінки:** хлібні крихти (Caption) на y 100, H1 на y 136, вміст з y 212. Виняток: «Order placed» без заголовка.
- **Футер** лише на Home, Shop (каталог і сторінка товару) та About us: скляна смуга з логотипом, email, телефоном, соцмережею й копірайтом.
- **Кнопка чату:** скляне коло 52 px, фіксоване на 24 px від правого й нижнього краю, на кожному екрані. Вікно чату відкривається над нею.
- Тема Light / Dark перемикається в **меню профілю** (скриншот 27: рядок «Theme» з перемикачем Light | Dark). Winter — третій режим, вмикається на сторінці Extras після покупки; поверх — шар снігу (декоративний, `pointer-events: none`, вимикається при `prefers-reduced-motion`).

Токени розмірів (з опису): Spacing 4–80; Radius xs 4 · sm 6 · md 12 · lg 16 · xl 24 · 2xl 32 · pill 999; Size: input-pill 44, menu-row 36, badge 24, thumb 96, stroke 1,5; Layout: card-padding 32, field-gap 24, menu-padding 8, dropdown-offset 8.

### Адаптивність
Макет лише десктопний (1440). Для планшета й телефона: зберегти наявну адаптивну поведінку сайту, але в новому стилі (те саме скло, кольори, шрифти). Поля 120 зменшуються до 16–24 на телефоні, сітки переходять в 1–2 колонки.

---

## 8. Чого НЕМАЄ в макеті (потрібно уточнити в дизайнерки або зробити в цьому ж стилі)

1. **Нова аналітика адміна.** У макеті (скриншоти 43, 44) — стара сторінка: Users, Orders, Total volume, New users, Average order, Active products, «Last 30 days», «Top categories», «Orders by status», «Top products». На сайті вже нова панель: вибір періоду, KPI зі змінами до попереднього періоду, графік з прогнозом, поради (insights), таблиця товарів з ABC, категорії й продавці, монетизація Extras, план закупівель, експорт CSV. Поки макета немає — оформити наявну панель у тому ж стилі (скляні картки як у KPI зі скриншота 43, стовпчики графіка кольору акценту, таблиці як у адмін-товарах 34, бейджі як `accent/soft`). Краще попросити дизайнерку домалювати.
2. **Блок рекомендацій на головній** («Popular right now» / «Recommended for you»). У макеті головної його немає (є лише в зимовому магазині підпис «Recommended for you» нижче). Оформити як ряд карток товару з «You may also like» на сторінці товару (скриншот 09), розмістити після «Popular Categories».
3. **Ціна зимової теми.** У макеті Extras «Winter theme — 5.00 $», а в проєкті тема коштує 1 500 DP, і в описі дизайнерки сказано, що реальні гроші ($) лише в поповненні DP. Вирішено в EX3: тема коштує 5.00 і купується тестовою оплатою карткою, як пакет DP. Валюта в застосунку — € (як у пакеті DP і на бекенді), у макеті — $.
4. **Логотип** — у макеті заглушка «Logo».
5. **Мобільні макети** — немає (див. «Адаптивність»).
6. Дрібниці: сторінка «Order placed» у макеті без заголовка; дані в макеті (Asian food, Spicy ramen bowl…) — приклади, на сайті показуємо реальні категорії й товари з API.

---

## 9. Етапи перенесення

- **D1. Основа:** шрифти, `tokens.css`, перемикання тем (Light / Dark / Winter), скло, кнопки, поля, бейджі, тости, скелетони, спінер, модальне вікно, випадаючий список — як спільні компоненти.
- **D2. Каркас:** шапка, футер, хлібні крихти й заголовки сторінок, кнопка й вікно чату, меню мови й профілю (з перемикачем теми).
- **D3. Магазин:** головна, каталог (фільтри, сортування, пагінація, скелетони), сторінка товару, кошик, checkout, order placed, обране, порівняння, About, 404.
- **D4. Акаунт:** вхід, реєстрація (з помилками), профіль, дашборд заощаджень, мої замовлення, деталі, трекінг.
- **D5. Адмінка:** товари, форма товару, журнал дій, аналітика (у тому ж стилі, див. розділ 8).
- **D6. Extras і фінальна перевірка:** Extras (тестова оплата, реклама, нагорода, зимова тема), усі стани помилок, перевірка всіх сторінок у трьох темах і на 375 px.

---

## 10. Оригінальний опис дизайнерки (Dev handoff — read me)

Read this before building the site. Tokens = local variables & styles of this file (Color has Light / Dark modes). Screens: sections “Магазин”, “Акаунт”, “Адмін-панель”, “Глобальне”, “Випадаючі списки”, “Extras”.

**Layout & grid**
- Canvas 1440. Content column 1200 (x 120–1320), side gutter 120 → Layout/* variables.
- Header: glass bar x104–1336, top 11, height 56. Logo left, nav centered, icon buttons right.
- Page header: breadcrumb (Caption) at y100, page title H1 at y136, content from y212. Exception: “Order placed” has no title.
- Grid gap 24, section gap 64.
- Footer only on Home, Shop (catalog + product page) and About us.
- Floating chat launcher: 52px glass circle, fixed 24px from right & bottom; chat window opens above it.

**Themes & tokens**
- Light / Dark = modes of the “Color” collection. Frames are named “… — light glass” / “… — dark glass”.
- Every variable has WEB code syntax → use as CSS custom properties, e.g. var(--color-text-primary). Swap values on [data-theme="dark"].
- Paint & effect styles are split per theme: Light/… and Dark/… (gradients, button layers).
- Spacing 4–80, Radius (xs 4 · sm 6 · md 12 · lg 16 · xl 24 · 2xl 32 · pill 999), Size (buttons, icons, stroke 1.5).
- Typography collection: font families + font sizes (size/*) + line heights (line-height/*); all text styles are bound to them. Also: state/error, state/error-soft, neutral/soft, Size (input-pill 44, menu-row 36, badge 24, thumb 96), Layout (card-padding 32, field-gap 24, menu-padding 8, dropdown-offset 8).

**Glass surfaces**
- Panels, cards, header, icon circles, pills = Glass/Surface fill + Glass/Edge stroke (1.5px, inside).
- CSS: background linear-gradient(glass/tint at 7% light / 5% dark → transparent); border = solid glass/edge + gradient overlay (pseudo-element with mask).
- Radius: cards & panels 24, large cards 32, images & thumbs 16, selected list row 12, buttons & chips pill.
- Product photos sit UNDER the glass edge — the edge is always the top layer.

**Buttons**
- Accent (jelly): Base = Button/Accent fill (+ Light/Button/Accent base effects), top = Button/Accent sugar (+ sugar effects with noise), label = Button/Accent label. Light: no stroke. Dark: Glass/Edge stroke.
- Secondary: Glass/Surface + Glass/Edge, label text/primary.
- Sizes: S — 38px high, Label/M 14px, padding 24 (tables, menus, card “Add”). M — 50px high, Button/L 20px, padding 32, min width 150 (default). L — 52px, full width: ONLY login / register.
- Buttons in one row share the same size; gap 16 (12 for S).

**Typography**
- Headings / prices: Unbounded. Body / UI: Nunito. Use the text styles (Display, Heading H1–H4, Price/M, Body L/M/S, Caption, Micro, Label L/M/S/XS/Emphasis/Title, Button/L).
- Must support EN / PL / UA (Polish diacritics + Cyrillic) — both fonts cover it.
- Colors: text/primary for headings & values, text/secondary for labels & captions, accent/default for prices and highlights.

**Icons & navigation**
- Icons 20px, line 1.5. Heart / cart / user = Flaticon UIcons (regular rounded); globe, scale (compare), chat are custom.
- Header icon buttons: 36px glass circles, gap 12. Order: language · favorites · compare · cart · profile.
- Nav pill highlights only Home / Shop / About us. Cart, checkout, order placed → cart icon; favorites → heart; compare → compare; account & admin → profile icon.
- Active icon — Light: accent button layers, no stroke. Dark: purple tint (accent/glow) + Glass/Edge.
- Product card: compare + heart icons right of the name; name is 1 line with ellipsis.

**Dropdowns & overlays**
- Dropdown menu: Glass surface + Shadow/Overlay S, radius 16, padding 8, rows 36px, Body 15px. Selected row = active pill (radius 12, h32) + Bold text.
- Opens 8px under the trigger (right-aligned for icon triggers); chevron rotates 180° when open.
- All expanded states with real options: section “Випадаючі списки”.
- Profile menu = same menu style. Chat window — Shadow/Overlay M. Modal — Shadow/Overlay L + overlay/scrim backdrop.

**Content notes**
- Nav: Home · Shop · About us · Extras. Extras page + test-payment modal: section “Extras”.
- Language switch in header opens English / Polski / Українська.
- All goods, balances and stats are in DP (Dopamine Points), e.g. “44,900 DP”. Real money ($) appears only in Extras → DP top-up (“1,000 DP for $2.00”, test card payment).

**Forms & error states**
- Underline input: label (Label/S, text/secondary) · value (Body/Input) · 1px line border/input. Pill input: glass surface, height 44.
- Error: label + line (or pill stroke) → state/error; helper text under the field in Caption, state/error, 6px below the line. Fields below move down — nothing overlaps.
- Login error is shown under the password field (“Incorrect email or password”), both lines red.
- Password field: Icon / eye component — State=Closed while the value is masked, State=Open when shown.
- All error screens: section “Помилки”. Messages are placeholders — replace with backend texts.

**States & system screens**
- Section “Стани”: component states sheet — hover / pressed / focus / disabled for buttons, icon buttons, inputs, checkbox, product card; loading button, skeletons, spinner, toasts.
- Screens: 404, shop loading (skeletons), product page with “Added to cart” toast, Extras — watching ad + reward toast.
- Winter theme = third mode “Winter” of the Color collection + Winter/… paint & effect styles; snowfall layer on top (decorative, no pointer events).
- New tokens: state/success(-soft), state/hover-overlay, state/pressed-overlay, border/focus.

**Component states sheet notes**
- Hover · Pressed · Focus · Disabled for every interactive element. Focus ring = border/focus 2px, 4px clear gap from the element. Disabled = 40% opacity, no hover.
- Skeleton blocks = neutral/soft, same radius as the real content. Optional shimmer: a lighter band moving left→right, 1.2s.
- Page / section spinner — 40px, accent.
- Toasts: Glass surface + Shadow/Overlay S, radius 16. Top-right under the header, 12px gap between toasts, auto-hide after 4s; error toasts stay until closed.

**Comment in the file (Катерина Кондратенко):** іконка для виклику чатбота має бути розміщена в правому нижньому кутку на кожному екрані, статична.
