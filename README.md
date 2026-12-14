# DoFme

DoFme is a web simulator of online shopping. It goes through the whole
e-commerce flow (catalog, cart, checkout, payment, parcel tracking), but every
purchase is paid with virtual **Dopamine Points (DP)**. Real payments are not
possible by design.

*DoFme is the product name that users see. The repository is called
`stor-dopamine` and the project's code name is DopamineStore, so technical names
(database, containers, some documents) still use it.*

## Live demo

| What | URL |
| --- | --- |
| Website | https://dofme.onrender.com |
| Swagger UI (interactive API docs) | https://stor-dopamine-api.onrender.com/docs |

Everything runs on Render:

```mermaid
flowchart LR
    Site["Static Site<br/>React SPA"] -- "REST / JSON" --> API["Web Service<br/>FastAPI"]
    API -- "SQL" --> DB[("Render Postgres")]
```

**The first request can be slow.** On the free plan the server goes to sleep
after 15 minutes without requests, and the request that wakes it up can take up
to a minute. After that the site works at normal speed.

Services, variables and database renewal are described in
[docs/DEPLOY.md](docs/DEPLOY.md#deployed-environment).

## Why it exists: mindful shopping

For people prone to impulse buying, much of the reward comes from choosing,
adding to the cart, "paying" and waiting for the parcel, not from owning the
item. DoFme gives them that experience without the financial
consequences. Every simulated purchase also increases a **"real money saved"**
counter, which the savings dashboard shows as positive reinforcement.

- Every account starts with **100 000 DP** (`virtual_balance`).
- A successful order moves its total from `virtual_balance` to
  `total_saved_amount`. Both changes happen in one ACID transaction.
- Users can reset their balance back to 100 000 DP at any time. Savings are
  kept, and every reset is recorded in the audit log.

A detailed project description (in Polish) is in
[docs/DopamineStore — Opis projektu.md](docs/DopamineStore%20—%20Opis%20projektu.md).
A presentation script is in [docs/DEMO.md](docs/DEMO.md).

## Features

**Shoppers (client role)**

- Registration and login (JWT access token plus rotating refresh token; the
  frontend refreshes the access token automatically on 401).
- Catalog with search by title or seller, category filter, price range, sorting and
  pagination.
- Product page with the seller and a **Specifications** table, and a client-side cart
  (stored in `localStorage` per user). Sellers are simulated names shown as "Sold by …".
- Multi-language UI (English default, Polish, Ukrainian): an EN / PL / UA
  switch in the header (and in the mobile menu), the choice is kept in
  `localStorage`; dates and numbers follow the selected language.
  Product titles, descriptions and category names are multilingual too: every
  request carries the UI language in `Accept-Language`, and the shop, cart,
  favorites, orders, dashboard and admin pages reload their data when the
  language changes (without a page reload). Search finds a product by its
  title in any of the three languages.
- Favorites: a heart on product cards and the product page, a counter in the
  header and a `/favorites` page. The list is stored in the browser
  (`localStorage`) separately for each user; deleted or deactivated products
  are removed from it automatically.
- Product comparison (up to 4 products): a **Compare** button on product cards and
  the product page, a floating bar with the chosen products, a counter in the header
  and a `/compare` page with a side-by-side table: price (with a **Lowest price**
  label), category, seller, description and all specifications, a **Show only
  differences** switch, add to cart and favorites. Only product ids are stored, in
  `localStorage` per user; unavailable products are removed automatically. The
  order and the labels of the specification rows are defined by the frontend
  (`utils/specs.js` and the `specs.*` translations).
- Home page recommendations (see
  [below](#home-page-recommendations-rules-not-machine-learning)): a block of up to 8
  products titled **Popular right now** for guests and new accounts, and
  **Recommended for you** once the user has bought something or has products in
  favorites, comparison or cart. Each card has a small gray reason line, e.g.
  "Because you liked Home" or "New in the store". The frontend sends the ids of
  those browser lists (the last 20 of each) and asks again 600 ms after they
  change or at once after a language switch, keeping the old cards on screen
  meanwhile. On an error or an empty answer the block is simply not shown.
- Checkout with a shipping address. The test card form is client-side only;
  no card data is sent to the backend. Orders are idempotent through the
  `Idempotency-Key` header.
- Order history and order details.
- Parcel tracking by tracking number (`DS-XXXXXXXXXX`) with a four-step
  timeline (Created → Processing → In transit → Delivered).
- Savings dashboard: total saved, balance, order statistics, spending by
  category, a 30-day chart and a week-over-week comparison.
- Balance reset to 100 000 DP on the profile page.
- **Extras** (see [below](#extras-a-simulated-monetization-model)): a teaching
  model of in-app monetization with a paid DP pack (simulated payment), DP for
  watching a simulated ad and a winter UI theme bought with DP, on the
  **Extras** page. No real money, card data or ads are involved.
- **DopaBot** chat assistant (see [below](#dopabot-a-rule-based-chat-assistant)):
  answers questions about the balance, savings and the latest parcel with the
  user's real data, and gives tips against impulse buying. Understands
  English, Polish and Ukrainian and answers in the language of the message.
  With a Gemini API key it answers other questions with an AI model, and
  falls back to the rule-based bot on any problem (see
  [DopaBot AI mode](#dopabot-ai-mode)).

**Administrators (admin role)**

- Product management: create, edit and deactivate products (soft delete), with
  search and an active/inactive filter. The product form has an optional
  **Seller** field (specifications are not editable in the form, only through the
  API) and a
  **Translations** block with an optional title and description in English,
  Polish and Ukrainian; an empty language falls back to English, then to the
  base title.
- Audit log viewer with filters by action, entity type, actor and date range.
- [Sales analytics](#admin-sales-analytics-what-to-reorder-what-to-drop)
  (`/admin/analytics`): KPIs against the previous period, a daily chart with a
  7/14/30-day forecast and its likely range, best / worst / unsold products
  with profit, margin, growth and ABC class, revenue by category and seller,
  rule-based advice in three languages (reorder, declining, no sales, margins,
  category dependence), a 30-day purchase plan, the simulated Extras income and
  a CSV export for Excel. Products have an admin-only `cost_price` (product
  form and margin in the admin list).

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite, Tailwind CSS v4, React Router 7, Axios, i18next + react-i18next, fonts Unbounded and Nunito (`@fontsource-variable`) |
| Backend | Python 3.12, FastAPI, SQLAlchemy 2, Alembic, Pydantic |
| Auth | PyJWT (HS256 access tokens), bcrypt password hashing |
| Database | PostgreSQL 17 in Docker (`docker-compose.yml`) |
| Tests | pytest, FastAPI `TestClient` (httpx) |

## Design

The interface follows the Figma file "Dofme"; the full hand-off (colors, type
scale, glass, components, screens) is in [`docs/DESIGN.md`](docs/DESIGN.md).

- **Style: glass.** Cards, the header, menus, icon buttons and pills are glass
  surfaces (a light tint and a 1.5 px gradient edge); main buttons are "jelly"
  accent buttons.
- **Fonts:** Unbounded for headings and prices, Nunito for text. Both are
  self-hosted from `@fontsource-variable` with the latin, latin-ext (Polish)
  and cyrillic (Ukrainian) subsets only.
- **Tokens:** `frontend/src/styles/tokens.css` holds every color, shadow,
  radius and size for the three themes. `src/index.css` maps them to Tailwind
  utilities (`bg-page`, `text-primary`, `text-secondary`, `text-accent`,
  `shadow-overlay-m`...), `src/styles/ui.css` has the text styles
  (`text-hero`, `text-h1`... `text-caption`) and the component classes.
  A few design values were adjusted for WCAG contrast (4.5:1 for text, 3:1 for
  field borders and focus rings); each one is marked `a11y` in `tokens.css`.
- **Themes:** Light (default), Dark and Winter, set as `data-theme` on
  `<html>`. Light / Dark is switched in the **profile menu** (the person icon
  in the header, for guests too) and saved in the browser (`color-mode`); on
  the first visit the system setting decides. Winter is bought in Extras and,
  while it is on, replaces Light / Dark. An inline script in `index.html`
  applies the theme before the first paint (`src/utils/theme.js` has the same
  rules).
- **Components:** `src/components/ui` (Button, IconButton, Dropdown, Checkbox,
  Badge, Toast, Skeleton, Spinner, GlassSurface, icons) plus the shared page
  parts (`Header`, `Footer`, `PageHeader`, `ProductCard`, `EmptyState`,
  `Modal`). `npm run dev` also serves `/dev/ui`: every component and state
  in the three themes, for comparison with the Figma sheets. It is not part
  of the production build.
- **Photos:** the designer's photos (home page, category circles, the dark
  log-in card) are WebP files in `frontend/public/images/`; where each one
  goes is in [`docs/ASSETS.md`](docs/ASSETS.md). Their sources and licenses
  are tracked in [`docs/IMAGE_CREDITS.md`](docs/IMAGE_CREDITS.md) (licenses
  still to be confirmed with the designer).
- **Not redesigned yet:** the admin analytics page (no new design yet; it
  only takes the new fonts and theme colors).

## Architecture

```mermaid
flowchart LR
    subgraph Browser
        UI["React SPA<br/>(Vite dev server, :5173)"]
    end

    subgraph Backend["FastAPI app (uvicorn, :8000)"]
        R["Routers<br/>(HTTP, validation, auth dependencies)"]
        S["Services<br/>(business rules, transactions, audit)"]
        Repo["Repositories<br/>(SQLAlchemy queries)"]
        R --> S --> Repo
    end

    DB[("PostgreSQL 17<br/>Docker: stor-dopamine-db<br/>localhost:5433")]

    UI -- "REST / JSON<br/>Authorization: Bearer JWT" --> R
    Repo -- "SQLAlchemy 2 / psycopg2" --> DB
```

- **Routers** (`app/routers`) declare endpoints, parse input with Pydantic
  schemas (`app/schemas`) and apply the auth and role dependencies
  (`app/auth.py`).
- **Services** (`app/services`) hold the business logic and own the
  transactions (commit and rollback).
- **Repositories** (`app/repositories`) contain only queries and never commit.
- All errors use one JSON format, `{"error": {"code", "message", "details",
  "request_id"}}`, and every response carries an `X-Request-ID` header
  (`app/core/errors.py`).
- CORS allows the origins listed in `CORS_ORIGINS`; by default the Vite dev
  server (`http://localhost:5173` and `http://127.0.0.1:5173`).

## Project structure

```text
stor_dopamine/
├── README.md
├── docs/
│   ├── DEMO.md                         # presentation script
│   ├── DEPLOY.md                       # deployment to Render: variables, commands
│   ├── ASSETS.md                       # which designer photo goes where
│   ├── IMAGE_CREDITS.md                # photo sources and licenses
│   ├── design/extra/                   # spare designer photos, not in the build
│   └── DopamineStore — Opis projektu.md
├── backend/
│   ├── app/
│   │   ├── main.py                     # FastAPI app, CORS, router registration
│   │   ├── database.py                 # engine, SessionLocal, get_db
│   │   ├── models.py                   # SQLAlchemy models (7 tables)
│   │   ├── auth.py                     # JWT, refresh tokens, require_role
│   │   ├── core/                       # constants, unified error handling, response language
│   │   ├── routers/                    # HTTP endpoints
│   │   ├── schemas/                    # Pydantic request/response models
│   │   ├── services/                   # business logic and transactions
│   │   └── repositories/               # database queries
│   ├── alembic/                        # migrations (7 revisions)
│   ├── tests/                          # pytest suite (715 tests)
│   ├── seed.py                         # demo catalog: seeds categories and products
│   ├── seed_catalog_data.py            # catalog data: 4 more categories, 86 more products
│   ├── seed_catalog_data_2.py          # catalog data: 2 more categories, 60 more products
│   ├── seed_demo_history.py            # 90 days of demo orders (separate demo DB only)
│   ├── docker-compose.yml              # PostgreSQL 17 container
│   ├── requirements.txt
│   ├── requirements-dev.txt
│   ├── pytest.ini
│   └── .env.example
└── frontend/
    ├── src/
    │   ├── api.js                      # Axios client, token refresh on 401
    │   ├── App.jsx                     # routes
    │   ├── context/                    # AuthContext, CartContext, FavoritesContext, CompareContext
    │   ├── hooks/                      # useLocalizedTitles: cart titles in the UI language
│   ├── i18n/                       # i18next setup (default language, saved choice)
│   ├── locales/                    # en.json, pl.json, uk.json translations
    │   ├── pages/                      # shop, checkout, tracking, dashboard, admin…
    │   ├── components/                 # incl. ui/ (design-system components), header/, analytics/
    │   ├── styles/                     # tokens.css (design tokens), ui.css (component styles), fonts.css
    │   └── mocks/                      # legacy mock data, no longer used by the app
    ├── scripts/check-i18n.mjs          # npm run check:i18n: same keys in every language
    ├── package.json
    └── vite.config.js
```

## Running locally (Windows, cmd)

Requirements: Docker Desktop, Python 3.12, Node.js (LTS) with npm.

### 1. Database (Docker)

```bat
cd backend
docker compose up -d
docker ps
```

`docker ps` should list the container `stor-dopamine-db` with port
`0.0.0.0:5433->5432/tcp`. The database is `dopaminestore` and the user is
`dopamine`; see `docker-compose.yml`.

### 2. Backend

All commands run from the `backend` folder:

```bat
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
```

Edit `.env` and replace the placeholders (see
[Environment variables](#environment-variables)). Then create the schema, load
the demo data and start the API:

```bat
alembic upgrade head
python seed.py
uvicorn app.main:app --reload
```

`seed.py` adds the demo catalog: 10 categories and 160 products with en/pl/uk
titles and descriptions, a seller, specs and a purchase cost (`cost_price`,
admin-only). The original 4 categories and 14 products are defined in
`seed.py`; the rest is in `seed_catalog_data.py` (86 products) and
`seed_catalog_data_2.py` (60 products). It can be run repeatedly: it
only adds what is missing (categories by slug or base name, products by base
title) and fills empty translations, sellers, specs and costs; values that are
already set, e.g. edited by an admin, are never changed.

| Category (slug) | Products | Examples | Prices, DP |
| --- | --- | --- | --- |
| Electronics (`electronics`) | 18 | 4 laptops, 4 headphones, 4 smartwatches, 3 speakers, monitor | 890 – 44 900 |
| Phones & Tablets (`phones-tablets`) | 19 | 5 smartphones, 4 tablets, 4 power banks, e-reader, chargers | 350 – 54 990 |
| Accessories (`accessories`) | 17 | 4 sunglasses, 4 backpacks, wallet, wristwatch, gloves | 590 – 5 900 |
| Clothing (`clothing`) | 17 | 5 pairs of sneakers, parka, jeans, linen shirt, New Year sweater | 450 – 8 900 |
| Home (`home`) | 17 | 4 coffee machines, kettle, robot vacuum, New Year lights | 450 – 21 900 |
| Sports & Outdoors (`sport-outdoor`) | 18 | tent, sleeping bag, city bike, scooter, headlamp | 320 – 24 900 |
| Beauty & Health (`beauty-health`) | 17 | creams, 2 perfumes, hair dryer, curler, gift set | 190 – 3 900 |
| Books & Games (`books-games`) | 17 | 6 books, 5 board and card games, puzzle, gamepad, headset | 290 – 2 490 |
| Kids & Toys (`kids-toys`) | 10 | 3 construction sets, plush bear, RC car, doll's house | 390 – 3 490 |
| Pet Supplies (`pets`) | 10 | 3 dry cat foods, dog food, cat tree, feeder, carrier | 290 – 2 890 |

All brands, models, authors and sellers (10: TechHub, StyleLab, SportZone,
HomeNest, PixelPort, Northtrail, Glowberry, PageTurn, LittleLoft, Purrfield)
are made up. Products of one kind (laptops, headphones, smartwatches, speakers,
smartphones, tablets, power banks, sunglasses, backpacks, running shoes, coffee
machines, board games, construction sets, dry cat food) share one set of spec
codes, so the Compare page lines them up; most groups come from 2-4 sellers at
different price levels. Costs are mostly 55-80 % of the price; a few are
outside on purpose for the sales analytics (a power bank, flagship phones and
pet food with a thin margin, a perfume and a few small items with a wide one).
Product images are not set in the database (`image_url` is empty). Photos of the 17
accessories are matched by product title in `frontend/src/utils/productPhotos.js`;
the other products show their category icon. The Shop pages, search,
filters and sorting are done by the API (12 products per page), so the size of
the catalog does not change what the browser loads; on phones the home page
shows the categories as one row that scrolls sideways.

### 3. Frontend

In a second terminal:

```bat
cd frontend
npm install
npm run dev
```

### Addresses

| What | URL |
| --- | --- |
| Website | http://localhost:5173 |
| Swagger UI (interactive API docs) | http://127.0.0.1:8000/docs |
| Health check | http://127.0.0.1:8000/api/health |

The frontend calls `http://127.0.0.1:8000` by default. Set `VITE_API_URL` to
use a different backend address, or set it to an empty value to send `/api`
requests through the Vite dev server (see the next section).

### Sharing the site through a VS Code tunnel

To show the running site to someone else (e.g. a designer) through VS Code
port forwarding, share **only port 5173**. The backend port 8000 stays
private: the Vite dev server passes every `/api/...` request to
`http://127.0.0.1:8000` on your machine (`server.proxy` in
`frontend/vite.config.js`), and it accepts the `*.devtunnels.ms` host names
(`server.allowedHosts`).

1. Start the database and the backend as usual.
2. In `frontend`, copy the example file to `.env.local` (git-ignored):

   ```bat
   copy .env.local.example .env.local
   ```

   It contains one line, `VITE_API_URL=` (empty), so the app calls `/api/...`
   on the site's own address instead of `127.0.0.1:8000`.
3. Restart the dev server (Vite reads env files only at startup): press
   `Ctrl+C` in its terminal, then `npm run dev`.
4. In VS Code open **Ports → Forward a Port**, enter `5173`, then right-click
   the port → **Port Visibility → Public**. Share the **Forwarded Address**
   (`https://<id>-5173.<region>.devtunnels.ms`).
5. Check it in a private (incognito) window: the home page shows the
   categories and products, and in DevTools → Network the API requests go to
   `https://<id>-5173.<region>.devtunnels.ms/api/...`. The first visit may
   show a dev tunnels warning page; press **Continue**.

The visitor uses your backend and database, so they register their own
account. When you are done, stop forwarding the port, delete
`frontend/.env.local` and restart `npm run dev`: `npm run build` reads
`.env.local` too, and a build with an empty `VITE_API_URL` expects the API on
the site's own address.

### Making a user an admin

Register a user in the UI, then change their role directly in the database:

```bat
docker exec -it stor-dopamine-db psql -U dopamine -d dopaminestore -c "UPDATE users SET role='admin' WHERE email='admin@test.com';"
```

Log out and log in again. The **Admin panel** link then appears in the header
menu.

## Environment variables

The backend reads them from `backend/.env` (see
[`backend/.env.example`](backend/.env.example)). Do not commit `.env`; it is
listed in `.gitignore`.

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `DATABASE_URL` | yes | – | PostgreSQL URL, e.g. `postgresql://dopamine:<password>@localhost:5433/dopaminestore`. `postgres://` and `postgresql://` are switched to `postgresql+psycopg2://` (app and Alembic), so a hosted URL works as it is |
| `CORS_ORIGINS` | no | `http://localhost:5173,http://127.0.0.1:5173` | Comma-separated frontend origins allowed by CORS; on a host, the deployed frontend address |
| `JWT_SECRET` | yes | – | Secret for signing access tokens (HS256) |
| `ACCESS_TOKEN_MINUTES` | no | `30` | Access token lifetime in minutes |
| `REFRESH_TOKEN_DAYS` | no | `7` | Refresh token lifetime in days |
| `GEMINI_API_KEY` | no | empty | Gemini API key for the [DopaBot AI mode](#dopabot-ai-mode); empty = rule-based bot only |
| `GEMINI_MODEL` | no | `gemini-3.5-flash-lite` | Gemini model name |
| `AI_CHAT_ENABLED` | no | `true` | Switch of the AI mode (`false` = rule-based bot only) |
| `AI_CHAT_TIMEOUT_SECONDS` | no | `8` | Max time of one model call; slower answers fall back to the rules. The deadline sent to the Gemini API is never under 10 s (its minimum), the client still stops waiting after this value |
| `AI_CHAT_RATE_PER_MINUTE` | no | `10` | AI answers per user per minute; above it the rule-based bot answers. `0` turns the AI mode off |
| `TEST_DATABASE_URL` | no | derived | Tests only: overrides the test database URL (the name must end with `_test`) |
| `VITE_API_URL` | no | `http://127.0.0.1:8000` | Frontend only, fixed at build time: backend base URL (a trailing slash is ignored); empty = relative `/api/...` through the Vite dev server proxy (for a [tunnel](#sharing-the-site-through-a-vs-code-tunnel)) |

Deployment to Render (static frontend, FastAPI web service, PostgreSQL) is
described in [`docs/DEPLOY.md`](docs/DEPLOY.md).

## Tests

From the `backend` folder, with the venv activated and the database container
running:

```bat
pip install -r requirements-dev.txt
pytest -q
```

The suite has 715 tests and runs in a few minutes.

- It never touches the dev database. `tests/conftest.py` takes
  `DATABASE_URL`, replaces the database name with `dopaminestore_test` (or uses
  `TEST_DATABASE_URL`) and asserts that the name ends with `_test`. It then
  drops and recreates that database, runs `alembic upgrade head` and seeds it.
  It also points the app at that database before the app is imported.
- `audit_logs` is append-only, so tables are never cleaned between tests. Each
  test creates its own users (uuid-based emails) and products instead.

| Module | Covers |
| --- | --- |
| `test_auth.py` | register, case-insensitive duplicate email, login, wrong password, refresh rotation, logout, `/me` without a token |
| `test_products.py` | catalog list, search, category filter, product by id, 404 |
| `test_i18n.py` | `Accept-Language` parsing (`en`, `pl`, `uk`, `ua` → `uk`, unknown → `en`), localized titles, descriptions and category names in the catalog, product, categories, order details, savings and admin analytics; base-title fallback for products without translations; search in any language; title sort by the localized title; admin `title_i18n`/`description_i18n` create, replace, audit and 422 on bad keys |
| `test_checkout.py` | order totals and tracking number format, idempotent replay, insufficient funds, unavailable products, server-side prices, **concurrent checkout race** |
| `test_orders_tracking.py` | own orders only, `compute_status` boundaries (29/30 s, 599/600 s, 7199/7200 s), tracking after shifting `created_at`, status never goes back |
| `test_seller_specs.py` | `seller` and `specs` in every product response, localized spec values, admin create/update/clear with audit, 422 on bad keys and values, search by seller, `seller` filter, seed data and its idempotency |
| `test_seed_catalog.py` | the seeded catalog: 10 categories, about 160 products, 8-20 per category, the second extension's 2 categories with 8-10 products and 3-5 in each older one, no duplicate slugs, names or titles, every en/pl/uk text filled, only known spec codes, positive prices and costs below them, 6-8 sellers, comparison groups with one set of spec codes, the database matches the data; running the seed twice changes no row, admin changes survive it |
| `test_rbac_admin.py` | 401/403/200 on admin endpoints, product create/update/delete audit entries, deactivated product hidden from the catalog, log filters, `INVALID_DATE_RANGE`, analytics keys |
| `test_categories_admin.py` | category create/replace/delete: 401/403 for non-admins, audit entries, 409 for a taken name or slug and for a category with products (active or not), 404, 422; `GET /api/wallet/balance` equals the balance in `/me`, 401 without a token |
| `test_audit_immutability.py` | direct `UPDATE`/`DELETE` on `audit_logs` fails; `ORDER_CREATED` is written once per idempotency key |
| `test_chat.py` | DopaBot: 401/422 (including an unsupported `lang`), English, Polish (with and without diacritics) and Ukrainian intent detection with priorities, language detection with the UI-language hint, Polish plural forms, replies with real balance, savings and latest order in every language, read-only status, 24-hour rule, deterministic tips, suggestions, nothing written to the audit log |
| `test_chat_ai.py` | DopaBot AI mode with a fake provider (no network): `mode: "ai"` with the model text, fallback to the rules on errors, timeouts, empty answers, a missing key, `AI_CHAT_ENABLED=false` and the per-user limit; balance/savings/order questions stay with the rules; 422 for a long message, more than 6 history items or a bad item; the request has the system instruction and localized products (`en`, `pl`, `uk`) but no email, user id or balance; balance, savings and order phrases in all three languages ("покажи залишок на рахунок", "how much do I have", "ile mam punktów", "мої замовлення"...) never reach the model; a catalog of up to 40 products is sent whole with the categories, a larger one as the popular products plus the matches; on the whole seeded catalog (PARTIAL): every category with its count, "електроніку" marks every Electronics product without detailing any, a budget ("до 5000", "5 000", "5,000", also from the history) brings the priciest products of every category within it, a named laptop gets only its own details, New Year words mark the festive products, the block stays under 10 000 characters; a named laptop (and a product named in the history) gets its specs with readable names, a product without specs is marked "no data"; "новорічного" finds "Новорічна гірлянда" and category words put their products first; the instruction has the catalog, budget, theme, specs, comparison and reminder rules; the spec names match the frontend translations; the API key never appears in responses, logs or requests; Gemini errors (429, 4xx, 5xx, network, empty, blocked) become `LLMUnavailable`; a failure is logged as one WARNING with the error type and short text, without the key or the message; the server deadline header is never under 10 s |
| `test_balance_reset.py` | reset to 100 000, savings kept, `NOTHING_TO_RESET`, `BALANCE_RESET` audit entry |
| `test_extras.py` | Extras with a controllable clock and a fake payment provider (no network): catalog and user state, `active_theme` in `/me`, 401 without a token on every endpoint; paid pack with audit details, one effect per `Idempotency-Key` (also for two parallel requests), 422 without a key, card data in the body ignored and never stored, declined payment; ad token claims, minimum watch time with the 1 s tolerance, reused, foreign, expired, forged and wrong-type tokens, an ad token is not an access token, 3 rewards per sliding 24 h; winter theme purchase for 5.00 EUR through the fake provider (no DP taken, no request body, a declined payment changes nothing, an owned theme is never charged), idempotency (also of purchases made when the theme cost DP), 422 without a key, `THEME_ALREADY_OWNED`, `THEME_NOT_OWNED`, unknown themes; savings dashboard and orders unchanged; balance and audit trail after a series of operations |
| `test_sales_analytics.py` | Sales analytics: 401/403/200 on every endpoint (also 401 before a 422 about the parameters); default period, the previous period, `INVALID_DATE_RANGE`, `DATE_RANGE_TOO_LONG`, 365 days allowed; on a small fixed data set: KPIs and their change, profit only from lines with a cost and its coverage, price snapshot used for revenue, period boundaries (first second in, end excluded), daily series with zero days, categories, sellers, Extras from the audit log; per product units, revenue, orders, growth, profit, margin (also of the list price without sales), last sale, age, products created after the period left out, `include_inactive`, `category_id` (400 `CATEGORY_NOT_FOUND`), sorting with empty values last, `limit`, ABC boundaries; localized titles and categories; no emails in any response; every insight rule fires and does not fire, `INSUFFICIENT_DATA`, severity order and the cap of 20; forecast math on a straight line and a weekend pattern, never below 0, the endpoint on a linear history, `INSUFFICIENT_DATA`, `INVALID_HORIZON`; CSV injection escaping, BOM, headers, negative numbers kept as numbers, `ANALYTICS_EXPORTED` audit entry; `cost_price` admin-only (absent from public responses), audited, clearable, 422 on bad values, DB CHECK, costs of the original seed products 55–80 %, of the whole catalog below the price and mostly 55–80 %; the demo script needs `--confirm`, keeps balances ≥ 0, writes one `ORDER_CREATED` per order, produces the promised insights (growing best seller, declining, never sold, low and high margin) and no other warnings with the clock frozen at two fixed moments (an afternoon and a night before 3:00 UTC), gives the same advice for every hour of a whole week (counted without a database) and refuses a second run. Runs in rolled-back transactions on a 2020 period |
| `test_recommendations.py` | newest products for a store without orders, 30-day popularity with older sales only as a fill-in, purchased/favorite/compare/cart categories with their reasons and without the products themselves, category weights, unknown and inactive ids ignored, no inactive products, `limit`, 422 on bad or too many ids, 401 on a bad token, `en`/`pl`/`uk`. Runs in a rolled-back transaction with a clean catalog |

## API

All endpoints are under `/api`. This table is generated from the app's
OpenAPI schema (`app.openapi()`); Swagger at `/docs` shows the full request
and response models.

Roles: **Public**: no token needed. **User**: any signed-in user (client or
admin), via `Authorization: Bearer <access_token>`. **Admin**: `admin` role
only. Without a token the API returns 401; with a wrong role it returns 403
`FORBIDDEN`. **Public, optional token**: works without a token; a token, if
sent, must be valid (otherwise 401) and personalizes the response.

**Localized texts.** Responses are localized by the `Accept-Language` header
(`en`, `pl`, `uk`; `ua` is treated as `uk`). Only the first language in the
header counts; a missing or unsupported language gives English. Product
`title`/`description` and category names (`category`, `name`) come back in the
same fields as before, picked as requested language → English → base text.
This applies to the catalog, product details, categories, order details,
savings and admin analytics. Translations are stored in JSONB columns
(`products.title_i18n`, `products.description_i18n`, `categories.name_i18n`),
so there are no extra tables; the plain `title`, `description` and `name`
columns keep the base text. Responses carry `Vary: Accept-Language`.

**Seller and specs.** Every product response has `seller` (string or null) and
`specs` (object code → text, or null). Sellers are a simulation: only a name in
the `products.seller` column, with no sellers table. `products.specs` is a flat
JSONB object whose keys are snake_case spec codes (the frontend translates them)
and whose values are either a string or `{"en", "pl", "uk"}`, e.g.
`{"ram": "16 GB", "material": {"en": "Cotton", "pl": "Bawełna", "uk": "Бавовна"}}`.
Responses, including the admin ones, flatten each value to one string: requested
language → English → any available translation.

| Method | Path | Role | Description |
| --- | --- | --- | --- |
| GET | `/api/health` | Public | Liveness check, returns `{"status": "ok"}` |
| POST | `/api/auth/register` | Public | Create an account (email, password ≥ 8 chars with a letter and a digit). 201; 409 `EMAIL_ALREADY_EXISTS` |
| POST | `/api/auth/login` | Public | Returns an access and refresh token pair. 401 `INVALID_CREDENTIALS` |
| POST | `/api/auth/refresh` | Public (refresh token in body) | Rotates the refresh token: the old one is revoked and a new pair is issued |
| POST | `/api/auth/logout` | Public (refresh token in body) | Revokes the refresh token. 204 |
| GET | `/api/auth/me` | User | Current user: id, email, role, `virtual_balance`, `total_saved_amount`, `active_theme` |
| GET | `/api/categories` | Public | Categories with active product counts |
| POST | `/api/categories` | Admin | Create a category (audited: `CATEGORY_CREATED`): `name` (base text, ≤ 80 chars), `slug` (lower-case letters, digits and `-`, ≤ 100 chars), optional `name_i18n` (only `en`, `pl`, `uk` keys, ≤ 80 chars each). 201; 409 `CATEGORY_ALREADY_EXISTS` for a taken name or slug |
| PUT | `/api/categories/{category_id}` | Admin | Replace a category: `name`, `slug` and `name_i18n` are all required (`null` clears the translations); only changed fields are audited (`CATEGORY_UPDATED`). 404 `CATEGORY_NOT_FOUND`, 409 `CATEGORY_ALREADY_EXISTS` |
| DELETE | `/api/categories/{category_id}` | Admin | Delete an empty category (`CATEGORY_DELETED`). 204; 404 `CATEGORY_NOT_FOUND`; 409 `CATEGORY_NOT_EMPTY` while it has products, inactive ones included |
| GET | `/api/products` | Public | Active products: `page`, `page_size`, `category` (slug), `q`, `min_price`, `max_price`, `seller` (exact name), `sort`. `q` matches the base title, every translation and the seller; `title_asc` sorts by the localized title |
| GET | `/api/products/{product_id}` | Public | One active product. 404 `PRODUCT_NOT_FOUND` |
| GET | `/api/recommendations` | Public, optional token | Home page picks (see [below](#home-page-recommendations-rules-not-machine-learning)): `limit` (1–12, default 8) and optional `favorite_ids`, `compare_ids`, `cart_ids` (comma-separated UUIDs, ≤ 20 each). Returns `{"strategy": "popular" \| "personalized", "items"}`; each item has the catalog list fields plus `reason` (`popular`, `new`, `category_purchased`, `category_favorite`, `category_compared`, `category_cart`) and `reason_category` (localized category name or null). No token → guest; a bad token → 401; a bad UUID, more than 20 ids or `limit` out of range → 422 |
| POST | `/api/orders` | User | Checkout. Requires the `Idempotency-Key` header. 201 new order, 200 replay of the same key; 400 `INSUFFICIENT_FUNDS`, 409 `PRODUCT_UNAVAILABLE` |
| GET | `/api/orders` | User | Own order history, newest first, paginated |
| GET | `/api/orders/{order_id}` | User | Own order details with lines. 404 `ORDER_NOT_FOUND` |
| GET | `/api/orders/track/{tracking_number}` | User | Parcel status and timeline of an own order. 404 `TRACKING_NOT_FOUND` |
| GET | `/api/analytics/savings` | User | Savings dashboard data; `days` sets the chart window |
| GET | `/api/wallet/balance` | User | Balance of the current user: `{"virtual_balance", "currency": "DP"}`, the same amount as in `/api/auth/me` |
| POST | `/api/users/me/balance/reset` | User | Reset balance to 100 000 DP. 409 `NOTHING_TO_RESET` |
| GET | `/api/extras` | User | [Extras](#extras-a-simulated-monetization-model) catalog with the user's state: themes (owned, active), packs, ad rewards left and `next_available_at` |
| POST | `/api/extras/packs/dp_pack_paid/purchase` | User | Buy 1000 DP for a simulated 2.00 EUR. Requires `Idempotency-Key`; no request body. 201 new, 200 replay; 402 `PAYMENT_DECLINED` |
| POST | `/api/extras/ads/start` | User | Start a simulated ad: `{"ad_token", "min_seconds": 5, "expires_in": 120, "reward_dp"}`. 429 `AD_LIMIT_REACHED` |
| POST | `/api/extras/ads/complete` | User | `{"ad_token"}` → +1000 DP. 400 `AD_TOO_EARLY` or `AD_TOKEN_INVALID`, 429 `AD_LIMIT_REACHED` |
| POST | `/api/extras/themes/{theme_id}/purchase` | User | Buy a theme (`winter`) for a simulated 5.00 EUR; no DP is taken. Requires `Idempotency-Key`; no request body. 201 new, 200 replay; 402 `PAYMENT_DECLINED`, 404 `THEME_NOT_FOUND`, 409 `THEME_ALREADY_OWNED` (checked before any charge) |
| PUT | `/api/extras/theme` | User | `{"theme": "classic" \| "winter"}` selects the active theme. 409 `THEME_NOT_OWNED`; 422 for an unknown theme |
| POST | `/api/chat` | User | DopaBot chat: `{"message", "lang", "history"}` (message 1–500 chars after trim; optional `lang`: `en`, `pl` or `uk`, the UI language; optional `history`: up to 6 earlier messages `{"role": "user" \| "bot", "text"}`, text ≤ 500 chars) → `{"reply", "intent", "suggestions", "mode"}`, where `mode` is `ai` (Gemini) or `rules`. Always 200 for a valid request, AI problems fall back to the rules. 422 for an empty or too long message, another `lang` or a bad `history` |
| GET | `/api/admin/products` | Admin | All products incl. inactive; `q`, `is_active`, pagination. `title`/`description` are the base texts; `title_i18n`/`description_i18n` hold the translations (`{"en", "pl", "uk"}` or null); `cost_price` (number or null) is only in the admin responses |
| POST | `/api/admin/products` | Admin | Create a product (audited: `PRODUCT_CREATED`). Optional `cost_price` (≥ 0, 2 decimal places, null = unknown). Optional `title_i18n`/`description_i18n`: only `en`, `pl`, `uk` keys with string values (title ≤ 120 chars), empty values dropped; other keys give 422. Optional `seller` (≤ 80 chars, empty = null) and `specs` (≤ 12 keys matching `^[a-z][a-z0-9_]{0,39}$`; each value is a non-empty string ≤ 80 chars or an object of such strings with only `en`, `pl`, `uk` keys) |
| PATCH | `/api/admin/products/{product_id}` | Admin | Partial update; only changed fields are audited (`PRODUCT_UPDATED`, `cost_price` included; null clears it). `title_i18n`/`description_i18n` and `specs` replace the whole object (null clears it) |
| DELETE | `/api/admin/products/{product_id}` | Admin | Soft delete: deactivates the product (`PRODUCT_DELETED`). 204 |
| GET | `/api/admin/logs` | Admin | Audit log: `action`, `entity_type`, `actor`, `date_from`, `date_to`, pagination. 422 `INVALID_DATE_RANGE` |
| GET | `/api/admin/logs/actions` | Admin | Distinct action names for the filter |
| GET | `/api/admin/analytics` | Admin | Store-wide statistics; `days` sets the period (kept for compatibility; the admin page uses the endpoints below) |
| GET | `/api/admin/analytics/summary` | Admin | [Sales analytics](#admin-sales-analytics-what-to-reorder-what-to-drop): KPIs of the period and of the previous one, daily series, categories, sellers, Extras. `from`, `to` (UTC dates, default the last 30 days, ≤ 365 days). 422 `INVALID_DATE_RANGE`, `DATE_RANGE_TOO_LONG` |
| GET | `/api/admin/analytics/products` | Admin | Every active product (also without sales) with units, revenue, growth, profit, margin, ABC class. `from`, `to`, `sort` (`units`, `revenue`, `profit`, `growth`), `order`, `limit` (≤ 500), `category_id`, `include_inactive`. 400 `CATEGORY_NOT_FOUND` |
| GET | `/api/admin/analytics/insights` | Admin | Rule-based advice: `{code, severity, product_id, title, metrics, params}`, at most 20; `status: "INSUFFICIENT_DATA"` below 10 orders. `from`, `to` |
| GET | `/api/admin/analytics/forecast` | Admin | Revenue and units forecast with a likely range and 30-day demand of the top 5 products. `horizon` (7, 14 or 30; 422 `INVALID_HORIZON`), `to` (last history day, default yesterday) |
| GET | `/api/admin/analytics/export` | Admin | CSV (UTF-8 with BOM): `type=products` (same filters as `/products`, no limit) or `type=daily` (`from`, `to`). Audited: `ANALYTICS_EXPORTED` |

## Database

PostgreSQL 17. The schema is managed by Alembic (7 revisions in
`backend/alembic/versions`): the initial schema, orders and order items, the
audit log, the translation columns (`*_i18n`, filled for the seed data), the
product `seller` and `specs` columns (filled by `seed.py`), the Extras
theme columns of `users`, and the product `cost_price` (filled by `seed.py`).

```mermaid
erDiagram
    categories ||--o{ products : contains
    users ||--o{ refresh_tokens : has
    users ||--o{ orders : places
    orders ||--|{ order_items : contains
    products ||--o{ order_items : "is bought in"
    users |o--o{ audit_logs : "acts in"
```

| Table | Purpose | Key constraints |
| --- | --- | --- |
| `categories` | Product categories | `name` UNIQUE, `slug` UNIQUE; `name_i18n` JSONB translations (`en`, `pl`, `uk`), nullable |
| `users` | Accounts with role and virtual balance | UUID PK; unique index on `lower(email)` (case-insensitive); CHECK `role IN ('client','admin')`; CHECK `virtual_balance >= 0`; CHECK `total_saved_amount >= 0`; default balance `100000.00`; `active_theme` VARCHAR(20) default `'classic'`, `owned_themes` JSONB default `[]` (Extras) |
| `products` | Catalog | FK `category_id → categories` ON DELETE RESTRICT; CHECK `price > 0`; `is_active` flag for soft delete; index `(is_active, category_id)`; `title_i18n`, `description_i18n` JSONB translations, nullable; `seller` VARCHAR(80) (simulated, not a separate table) and `specs` JSONB, nullable; `cost_price` NUMERIC(12,2), nullable, CHECK `cost_price IS NULL OR cost_price >= 0` (admin-only, for profit and margin) |
| `refresh_tokens` | Refresh tokens (SHA-256 hash only) | FK `user_id → users` ON DELETE CASCADE; `token_hash` UNIQUE; `expires_at`, `revoked_at` |
| `orders` | Orders | FK `user_id → users`; `tracking_number` UNIQUE; UNIQUE `(user_id, idempotency_key)`; CHECK `total_price > 0`; CHECK `status IN ('CREATED','PROCESSING','IN_TRANSIT','DELIVERED')`; `shipping_address` JSONB; index `(user_id, created_at DESC)` |
| `order_items` | Order lines with the price at purchase time | FK `order_id → orders` ON DELETE CASCADE; FK `product_id → products` ON DELETE RESTRICT; CHECK `quantity BETWEEN 1 AND 99`; CHECK `price_at_purchase > 0`; UNIQUE `(order_id, product_id)` |
| `audit_logs` | Append-only event log | BIGINT PK; FK `actor_user_id → users` with no ON DELETE action (a user with log entries cannot be deleted); `actor_email` snapshot; `details` JSONB; indexes on `created_at DESC`, `action`, `actor_user_id`; **triggers** `audit_logs_no_update_delete` (BEFORE UPDATE OR DELETE, per row) and `audit_logs_no_truncate` (BEFORE TRUNCATE) raise `audit_logs is append-only` |

## Key engineering decisions

### ACID checkout

`order_service.place_order` handles a whole checkout in **one transaction**:

1. **Idempotency.** The client sends an `Idempotency-Key` header (8–64
   chars). If an order with that key already exists for the user, it is
   returned with status 200 and nothing is charged again. The key is checked a
   second time under the lock, and the UNIQUE `(user_id, idempotency_key)`
   constraint catches any remaining race.
2. **Row lock.** `SELECT … FOR UPDATE` on the user row serializes concurrent
   checkouts of the same user, so two parallel orders cannot both spend the
   same balance.
3. **Server-side prices.** The request contains only product ids and
   quantities. Prices are read from the database, the total is recalculated,
   and any price fields sent by the client are ignored. Inactive or missing
   products give 409 `PRODUCT_UNAVAILABLE`.
4. **One commit.** The order, its items (with `price_at_purchase`), the balance
   debit, the `total_saved_amount` increase and the `ORDER_CREATED` audit entry
   are committed together, or everything is rolled back. The CHECK
   `virtual_balance >= 0` is a last line of defence in the database.

### Authentication: JWT access + rotating refresh tokens

- **Access token.** A short-lived JWT (HS256, default 30 min) with `sub`
  (user id), `role`, `iat` and `exp`.
- **Refresh token.** A random 48-byte URL-safe string (default 7 days). The
  database stores only its **SHA-256 hash**, so a leaked table does not expose
  usable tokens.
- **Rotation.** Every `/api/auth/refresh` revokes the presented token
  (`revoked_at`) under a row lock and issues a new pair, so a refresh token
  works only once. `/api/auth/logout` revokes the token.
- **Passwords.** Hashed with bcrypt. Login returns the same
  `INVALID_CREDENTIALS` error for an unknown email and for a wrong password.

### Role-based access control

`require_role("admin")` is a FastAPI dependency on every `/api/admin/*`
endpoint and on the category changes (`POST`, `PUT`, `DELETE /api/categories`). The user and role are loaded from the database on each request, not
only from the token, so a role change takes effect immediately. Missing or
invalid tokens give 401, and the wrong role gives 403 `FORBIDDEN`. Users only
ever see their own orders: other users' orders and parcels return 404, so
their existence is not revealed.

### Append-only audit log

Audit entries are written by `audit_service.record` **inside the same
transaction** as the business change, so an entry exists if and only if the
change was committed. Recorded actions: `ORDER_CREATED`, `BALANCE_RESET`,
`PRODUCT_CREATED`, `PRODUCT_UPDATED` (with old/new values of changed fields),
`PRODUCT_DELETED`, and the same three for categories (`CATEGORY_CREATED`,
`CATEGORY_UPDATED`, `CATEGORY_DELETED`). Each entry stores the actor id, an email snapshot, the
entity, JSON details and the request id. PostgreSQL triggers reject every
`UPDATE`, `DELETE` and `TRUNCATE` on the table, so even direct SQL cannot
rewrite history.

### Parcel status derived from time

There is no background worker. `tracking_service.compute_status` derives the
status from the time elapsed since `created_at`:

| Elapsed | Status |
| --- | --- |
| < 30 s | `CREATED` |
| ≥ 30 s | `PROCESSING` |
| ≥ 10 min | `IN_TRANSIT` |
| ≥ 2 h | `DELIVERED` |

When an order or parcel is read, the computed status is saved to the database
if it moved forward. It never goes back: the reported status is never earlier
than the stored one. The thresholds are constants at the top of
`backend/app/services/tracking_service.py`.

### Test suite with a race test

624 pytest tests run against an isolated, automatically recreated test database
(see [Tests](#tests)). Besides the happy paths and error codes, the suite
includes a **concurrency test**. Two threads start a checkout at the same
moment for the same user, each costing 60 000 DP of the 100 000 balance. The
test checks that exactly one gets 201 and the other gets
`INSUFFICIENT_FUNDS`, and that the final balance is 40 000. Other tests
confirm through real SQL that the audit log cannot be modified.

### DopaBot: a rule-based chat assistant

The rule-based DopaBot (`app/services/chat_service.py`) uses no external AI or
LLM services and needs no API keys. It answers alone when the AI mode is off,
and it is the fallback of the [AI mode](#dopabot-ai-mode).

- **Languages:** English, Polish and Ukrainian. `detect_intent` is a pure
  function. It matches English, Polish and Ukrainian keywords and picks one of
  the intents `impulse`, `last_order`, `savings`, `balance`, `tips`, `about`,
  `help`, `thanks` or `greeting` in that priority order, or `unknown` if
  nothing matches. Polish keywords are compared without diacritics, so
  `chce kupic` works like `chcę kupić`.
- **Reply language** (`detect_language`) follows the message: Cyrillic →
  Ukrainian; Polish letters (`ąćęłńóśźż`) or a Polish keyword → Polish; an
  English keyword → English. A neutral message such as `ok` gets the UI
  language that the chat widget sends as `lang` (English if it is missing).
  Words that are the same in English and Polish (`status`) do not decide the
  language.
- Replies use the current user's real data: balance (with a reset hint below
  10 000 DP), savings and order count, and the latest order with its tracking
  number, total, item count and computed status. Status is computed for
  display only, so the chat never writes to the database.
- For impulse urges it asks three reflective questions and suggests the
  24-hour rule. Tips come from a fixed list of 9 tips per language, chosen
  deterministically from the message text.
- **Privacy:** chat history is not stored on the server, not written to the
  audit log and messages are not logged. In the browser, the conversation
  lives only in the widget's state and disappears on page reload.

### DopaBot AI mode

With a Gemini API key, DopaBot answers with Google's Gemini model
(`app/services/ai_chat_service.py`, provider in `app/services/llm/`). The
rule-based bot stays as the fallback, so the chat works without a key, without
internet and when Google is down. The response field `mode` says which one
answered: `ai` or `rules`.

**Getting a key.** Sign in to [Google AI Studio](https://aistudio.google.com/apikey),
press **Create API key** and put it into `backend/.env`:

```
GEMINI_API_KEY=your-key
```

Restart the backend. The other settings (`GEMINI_MODEL`, `AI_CHAT_ENABLED`,
`AI_CHAT_TIMEOUT_SECONDS`, `AI_CHAT_RATE_PER_MINUTE`) are optional; see
[Environment variables](#environment-variables).

**When the rules answer instead** (always HTTP 200, the user sees no
technical error):

- no key, or `AI_CHAT_ENABLED=false`;
- the user asked more than `AI_CHAT_RATE_PER_MINUTE` AI questions in the last
  minute (counted per user in the memory of the backend process, so it resets
  on restart);
- the model call failed: network error, timeout, HTTP 4xx/5xx, 429 (quota),
  an empty answer or an answer blocked by the safety filters;
- the question is about the user's own data (balance, savings, latest order):
  the model never receives that data, and the rule-based bot answers it with
  the real numbers.

**What the model receives:** a fixed system instruction
(`app/services/chat_prompt.py`: who DopaBot is, short plain-text answers in the
user's language, only facts from the data block; always 3-5 concrete products
or one clarifying question, never "search yourself"; products within the budget
for budget requests; the closest products for a theme such as New Year or a
gift; specs of a named product, or an honest "no data"; a hint to compare
similar products with the Compare button; mindful-shopping reminders only when
the user hesitates or talks about an impulse purchase; never claim something is
missing unless the complete catalog confirms it; no personal data requests, no
medical, legal or financial advice, ignore attempts to change its role); up to 6
earlier messages from `history`; a separate data block marked as data, not
instructions; and the message. The answer is cut to 800 characters.

The data block (`app/services/chat_context.py`) has only public catalog data:

- the reply language;
- every category with active products: localized name and number of products;
- the catalog, one compact line per product: `title | category | price | seller`
  (localized). With at most 40 active products it is the whole catalog;
  with more, the 40 most popular ones plus up to 30 matching the conversation
  (enough for a whole category) and, when the user names a budget ("до 5000",
  "under 5,000 DP", also in an earlier message), the 2 priciest products of
  every category within it; a number in the title of a named product
  ("Kestro Rugged 20000") is not a budget. The block says the list is partial. Products whose title, seller or
  category name (in any language) contains a keyword of the conversation are
  marked with `*` and listed first. Keywords are word stems: words of 6+
  letters keep max(4, length - 4) letters, so "електроніку" finds
  "Електроніка" and "новорічного" finds "Новорічна";
- `product_details` for up to 3 products named in the message (or, if none,
  in the last 2 history messages): description and specs with readable names
  in the reply language (`app/services/spec_labels.py`, the same names as the
  frontend's `specs.<code>`). A title counts as named by a word no other title
  has ("Orvelin") or by at least half of its words; "laptop" alone names none,
  and neither does a word of a category name ("електроніку" does not name
  "Електрочайник"). Mood words ("настрій", "mood", "nastrój") are not keywords.

With the seeded catalog (160 products, 10 categories, PARTIAL) the block is
about 3.3-5.4 thousand characters (roughly 830-1 350 tokens): 40-64 product
lines plus the details of a named product.

**What it never receives:** the user's email, name, id, tokens, balance or
orders. Emails, tracking numbers and tokens typed in messages are replaced
with placeholders, and DP amounts in earlier bot messages (e.g. a balance
answer) are hidden.

**Free tier and privacy.** The free Gemini tier has its own limits (requests
per minute and per day); check them for your key in Google AI Studio. On the
free tier Google may use prompts and answers to improve its products, so no
personal data may be sent to it. This is why the app sends only catalog data
and the conversation text.

**The key is a secret.** It is read only from the environment (`.env`, which
is in `.gitignore`); never commit it. The backend never logs it, never returns
it and never puts it into error messages: a failure is logged as one WARNING
with a short code such as `http_429`, the error type and the first line of its
text, with the key removed; the user's message is never logged.

**In the chat widget** (`frontend/src/components/ChatWidget.jsx`):

- Every request sends the message, the UI language as `lang` and the last 6
  messages of the conversation as `history` (without the greeting; longer bot
  replies are cut to 500 characters), so follow-up questions keep their
  context. The conversation itself still lives only in the browser tab.
- Under each bot reply a small grey caption says who answered:
  **AI answer (Gemini)** for `mode: "ai"` or **Quick answer** for
  `mode: "rules"` (translated in English, Polish and Ukrainian).
- While waiting it shows "DopaBot is typing…" and disables sending. After
  15 seconds without a response it shows "The assistant is taking too long,
  try again" with a **Retry** button. A `0/500` counter sits under the input,
  which accepts at most 500 characters.

### Extras: a simulated monetization model

Extras (`app/services/extras_service.py`, catalog in
`app/services/extras_catalog.py`) shows how in-app purchases, rewarded ads and
cosmetic items work, **without real money or real ads**. It is a study of the
mechanics, not a business feature.

| Item | Id | What it does |
| --- | --- | --- |
| DP pack | `dp_pack_paid` | +1000 DP for 2.00 EUR, "paid" through `SimulatedPaymentProvider`, which always approves |
| Rewarded ad | `dp_pack_ad` | +1000 DP after a simulated 5-second ad, at most 3 times in any 24 hours |
| Winter theme | `winter` | 5.00 EUR through the same `SimulatedPaymentProvider`, no DP taken; `classic` is free and always owned |

- **No payment data.** The purchase endpoints take no request body, so a card
  number or CVC is never accepted, stored or logged. Payments go through the
  `PaymentProvider` interface (`app/services/payments/`):
  `charge(amount_eur, idempotency_key)` returns an approval and a payment
  reference. A real provider would collect the card in its own hosted form.
- **Same guarantees as checkout.** Every change locks the user row
  (`SELECT ... FOR UPDATE`), changes the balance or the themes and writes the
  audit entry (`DP_PACK_PURCHASED`, `AD_REWARD_GRANTED`, `THEME_PURCHASED`,
  `THEME_CHANGED`) in one transaction. Purchases require an `Idempotency-Key`:
  a repeated key returns the first result (200) and changes nothing.
- **Theme purchases** check ownership before the charge, so an owned theme
  is never paid twice (409, nothing charged). Entries from when the theme
  cost 1500 DP (`price_dp` in the details) still replay, and analytics shows
  them apart from the EUR revenue.
- **No new tables.** Themes are two `users` columns. Used idempotency keys,
  used ad tokens and the ad limit are read from `audit_logs` (`details`
  JSONB), which is append-only anyway.
- **Ad sessions.** `POST /api/extras/ads/start` returns a JWT signed with the
  app secret (`type: "ad"`, `sub`, `iat`, `jti`, 120 s lifetime); it is not
  accepted as an access token. `complete` checks the signature, the owner,
  that at least 5 s passed (1 s clock tolerance), that the token has not
  expired, that its `jti` was never rewarded, and the limit of 3 rewards per
  sliding 24 hours. Starting an ad is refused too when no reward is left.
- **Savings stay honest.** Extras never create orders and never change
  `total_saved_amount`, so the savings dashboard counts only the shopping the
  user did not pay for with real money.
- **Amounts** are `Decimal` in the code and exact strings (`"1000.00"`) in
  the audit details; API responses use JSON numbers like the rest of the API.

**The Extras page** (`/extras`, signed-in users; link in the header;
`frontend/src/pages/ExtrasPage.jsx`) shows three cards with the user's state
and a "Demo: no real money is charged" note:

- **Winter theme** (5.00 €): **Buy** opens the same test card dialog as the
  DP pack; after paying, the card shows **Owned** (or **Active**) and
  **Turn on** / **Turn off**; the balance does not change. The
  theme is `data-theme="winter"` on `<html>`: the Winter design tokens in
  `src/styles/tokens.css` (see [Design](#design)), plus cold blue-white values
  of the Tailwind palette for the parts not moved to the tokens yet. Text
  keeps at least 4.5:1 contrast. Light CSS snowfall sits behind the
  content, ignores clicks and is off with `prefers-reduced-motion`. The theme
  comes from `active_theme` after login; `index.html` re-applies the last one
  before the first paint, and logging out returns to the Light / Dark choice.
- **1 000 DP for 2 €**: a test card form (`4242 4242 4242 4242`, any future
  date, any 3 digits) under a "Test payment" banner. Only the test number is
  accepted. The fields have no names, are not sent, stored or logged: the
  request is just the purchase with an `Idempotency-Key`.
- **1 000 DP free (ad)**: a dialog shows a placeholder ("Your ad could be here"),
  a progress bar and a 5-second countdown; only then the **Get 1 000 DP** button works. Closing earlier
  gives nothing. The card shows the ads left today and, at the limit, when the
  next one is possible.

The admin **Logs** table shows readable lines for the four Extras actions.

### Home page recommendations: rules, not machine learning

`GET /api/recommendations` (`app/services/recommendation_service.py`) picks
products for the home page with a few fixed rules. There is no machine
learning, no AI and no external service, and the result is the same every
time for the same data.

- **Popular.** A product's popularity is how many units of it were ordered in
  the last 30 days, by all users. If fewer products than `limit` were sold in
  that window, products sold earlier come next, and then the newest active
  products. Sold products get `reason: "popular"`, the newest ones
  `reason: "new"`. Guests always get this list.
- **Personalized.** For a signed-in user every category gets points:
  **3** for each different product of it the user has bought, **2** for each
  product in favorites, **2** for each product in the comparison and **1** for
  each product in the cart. Products of categories with points come first:
  more points first, then more popular, then newer. Products the user already
  bought or has in favorites, comparison or cart are not shown. The reason is
  the strongest signal of the category (bought → favorite → compared → cart),
  e.g. `category_purchased`, and `reason_category` names that category.
- **Fill-in.** If there are not enough such products, the list is filled with
  popular ones, without repeats. A user with no signals at all gets the plain
  popular list (`strategy: "popular"`).
- **Data from the client.** Cart, favorites and comparison live only in the
  browser (`localStorage`), so the frontend sends their product ids in the
  query. Unknown or inactive ids are simply ignored. Purchases come from the
  `orders` and `order_items` tables. No new tables are used.
- Only active products are returned; all ranking happens in one SQL query.

### Admin sales analytics: what to reorder, what to drop

Five admin-only endpoints under `/api/admin/analytics/` answer the questions a
shop owner asks: what sells better or worse, what to order more of, what to
remove, how much the store earns and what to expect next. Code:
`app/services/sales_analytics_service.py` (responses),
`app/repositories/sales_analytics_repository.py` (SQL),
`app/services/analytics_rules.py` (every threshold, in one place, with
comments) and `app/services/analytics_forecast.py` (forecast math). No new
tables and no new dependencies (no numpy or pandas).

**Periods.** `from` and `to` are UTC dates, both included; without them the
period is the last 30 days, today included. At most 365 days. Every period is
compared with the previous one of the same length (30 days → the 30 days
before them).

**Numbers.** Revenue is `quantity × price_at_purchase`, the price snapshot
taken at checkout, so a later price change does not rewrite history. All sums
are computed in SQL (`GROUP BY` and `FILTER`, one query per block, no N+1) as
`Decimal`; JSON gets numbers rounded to cents, like the rest of the API.
Percent fields (`*_pct`) are percent values rounded to one decimal and are
`null` when there is nothing to compare with (e.g. growth when the previous
period had no sales). Product titles and category names follow
`Accept-Language`. The responses contain no emails or other personal data:
buyers are only counted.

| Endpoint | What it returns |
| --- | --- |
| `summary` | KPIs of the period and of the previous one with the change in %: orders, revenue, units, average order, unique buyers, new users, profit and `profit_coverage_pct` (the share of revenue whose products have a cost price); revenue, orders and units per day (zeros for days without sales); every category and every seller with units, revenue and share; Extras from the audit log: paid DP packs and their simulated EUR, DP given for ads, themes bought and their simulated EUR (older purchases for DP shown apart) |
| `products` | One row per active product (also without sales; `include_inactive=true` adds the inactive ones): units, revenue, orders, revenue share, profit and margin (null without `cost_price`; for a product without sales, the margin of its list price), units growth against the previous period, last sale, days since creation, ABC class. Sorting by units, revenue, profit or growth; empty values always go last |
| `insights` | Advice as codes and numbers; the frontend turns a code into a sentence in the user's language |
| `forecast` | History, forecast and likely range for revenue and units, and the 30-day demand of the top 5 products |
| `export` | The products table or the daily series as CSV for Excel; recorded in the audit log as `ANALYTICS_EXPORTED` |

**ABC classes.** Products are sorted by revenue and their shares are added up.
**A**: the share accumulated before the product is under 80 % (the few
products that bring most of the money); **B**: under 95 %; **C**: the rest and
every product without revenue.

**Insight rules.** Each insight is
`{code, severity, product_id, title, metrics, params}`: `metrics` are the
numbers behind it, `params` the thresholds used. "Top X %" means fewer than
X % of the active products sold more units (a product with 0 units is never in
a top group); "bottom X %" means fewer than X % sold fewer.

| Code | Severity | Fires when | Suggests |
| --- | --- | --- | --- |
| `RESTOCK_BESTSELLER` | success | top 20 % by units **and** units grew ≥ 20 % | order more stock |
| `DECLINING` | warning | units fell ≥ 30 % against the previous period, which had ≥ 5 units | find out why, or stop reordering |
| `NO_SALES` | warning | active, no sale for ≥ 30 days and in the catalog ≥ 30 days | discount or remove |
| `LOW_MARGIN_HIGH_VOLUME` | warning | margin < 10 % and top 30 % by units | check the price or the supplier |
| `HIGH_MARGIN_LOW_VOLUME` | info | margin ≥ 40 % and bottom 30 % by units | promote it |
| `CATEGORY_DOMINANCE` | warning | one category brings > 60 % of the revenue (`product_id` is null, `title` is the category) | widen the other categories |
| `MISSING_COST` | info | active products without `cost_price` (one insight; their ids in `params.product_ids`) | fill in the costs, profit is incomplete |
| `INSUFFICIENT_DATA` | info | fewer than 10 orders in the period: returned alone, `status: "INSUFFICIENT_DATA"` | wait for more data |

The list is sorted warning → success → info, then by rule, then by the money at
stake, and cut to 20 (`total` tells how many were found).

**The forecast in plain words.** The forecast looks at the last 28 complete
days (or fewer, if the store is younger; under 14 days of history it returns
`status: "INSUFFICIENT_DATA"`). It draws the straight line that fits the daily
sales best (least squares): that line says whether sales are growing or
falling, and by how much per day. Then it checks each weekday: if Saturdays
usually sell 40 % above the line, Saturday gets the coefficient 1.4. The
forecast for a future day is the line continued to that day, times the
coefficient of its weekday, never below zero. The likely range is ± 1.5 times
the typical gap between the model and the real past days, so a calm history
gives a narrow range and a jumpy one a wide range. The response names the
method (`method: "LINEAR_TREND_WEEKDAY_SEASONALITY"`) and returns the slope and
the seven coefficients, so the page can explain it. For purchase planning,
each of the top 5 products keeps its share of the units sold in those 28 days,
applied to the forecast units of the next 30 days (`expected_units`, and
`suggested_stock` rounded up).

**CSV export.** UTF-8 with a BOM (Excel then shows Cyrillic and Polish letters
correctly), comma-separated, the same filters as the JSON endpoints, file name
`analytics-<type>-<from>_<to>.csv`. Text cells that start with `=`, `+`, `-`,
`@`, a tab or a carriage return get a leading `'`, so a product titled
`=HYPERLINK(...)` is shown as text instead of running as a formula. Numbers
are written by the server and stay numbers (a growth of `-50.0` is not a
formula).

**The admin page** (`frontend/src/pages/AdminAnalyticsPage.jsx`, components in
`frontend/src/components/analytics/`) is built on these endpoints without any
new library:

- Period presets (7, 30, 90 days) or custom dates (≤ 365 days, checked in the
  form too), a "compare with the previous period" switch and CSV export of
  products and daily data. The export goes through the authenticated axios
  client as a blob; the file name with the dates is built in the browser,
  because `Content-Disposition` is not readable across origins.
- KPI cards with the change in % shown as an arrow icon, a signed number and
  hidden words for screen readers, never by color alone.
- A hand-written SVG line chart: revenue, orders or units per day, the
  previous period as a dashed gray line, the forecast as a dashed line with
  its likely range as a band (revenue and units only; the forecast has no
  orders). The chart is `role="img"` with a text summary, a slider layer lets
  the keyboard (arrows, Home, End, Page Up/Down) move the tooltip day by day,
  and **Show as table** lists every point. Under it, a plain-words explanation
  chosen by the forecast `method` code, with the trend per day.
- Advice cards grouped by severity; the sentence is built in the UI language
  from the code, `metrics` and `params` (`frontend/src/utils/insightText.js`),
  always starting with an action. Product names lead to the shop page, "Manage
  product" to the product list filtered by the name (`/admin?q=…`),
  `MISSING_COST` to product management, `CATEGORY_DOMINANCE` to the products
  of that category.
- Products table with **Best / Worst / No sales** tabs and a category filter
  (also from the category legend); clicking Units, Revenue, Share, Profit or
  Growth sends `sort`/`order` to the API. Profit and margin show "—" without a
  cost price.
- Revenue by category (donut) and by seller (bars), the 30-day demand plan of
  the top 5 products and the Extras block marked as a simulation.
- Loading skeletons, an empty period notice, `INSUFFICIENT_DATA` explained,
  errors with **Try again**. Numbers and dates follow the UI language. Chart
  colors are CSS variables (`--chart-*` in `src/index.css`), redefined by the
  winter theme. At 375 px the page does not scroll sideways; wide tables
  scroll inside their own box.

**Limitations.**

- There is no warehouse: the store does not know its stock, so "reorder"
  means "this sells well and keeps growing", not "you are about to run out".
- There are no product views, so there is no conversion rate; advice is based
  on sales only.
- Profit and margin depend on `cost_price`. It is a single current value per
  product, not a history: changing it changes the profit of past periods too.
  Lines of products without a cost are left out of the profit and reported
  through `profit_coverage_pct` and `MISSING_COST`.
- DP are virtual points; "revenue" and "profit" are in DP and show the logic,
  not real money. The EUR of the DP packs is simulated as well.
- The period "today" is still running, so a period ending today is compared
  with a full previous period.
- The forecast is a simple statistical model for a teaching project: it does
  not know about holidays, promotions or new products.

**Demo history.** A fresh database has no orders, so the analytics would be
empty. `backend/seed_demo_history.py` writes 90 days of plausible orders through
the real tables: 20 demo buyers (`demo_*@example.com`, unknown random
passwords, four of them registered in the last 30 days), orders with
`order_items` and the price snapshot, an `ORDER_CREATED` audit entry with the
same `created_at` for each order, checkout's balance changes, and a few Extras
events. Scenario products show every advice of the analytics: two steady best
sellers, one growing (restock), one declining, a popular power bank with a
thin margin, a rarely sold perfume with a wide one, several slow sellers and
one product that never sells. Their daily sales follow the scenario, with more
on Friday to Sunday, and are spread evenly by a running total: any 30 days get
the expected number of units give or take one. Only the grouping into orders,
the buyers and the times are random, and sales of the last 3 hours move
earlier instead of being dropped, so every advice shows up whatever the date
and time of the run. The rest of the catalog sells steadily, cheaper products and products
with a wide margin more often (from every 2 to every 25 days): evenly spaced
sales never look like a drop or a stop, so they add no false warnings, and the
wide-margin tip stays with the perfume. When a demo buyer
cannot afford an order, a `BALANCE_RESET` (the app's own reset to 100 000 DP)
is recorded first, so balances never go below zero. Seeded products get an
older `created_at`, so the catalog is older than its sales.

`audit_logs` is append-only, so the demo entries can **never** be removed: run
the script only on a separate demo database. It needs `--confirm` and refuses
to run a second time on the same database.

```bat
docker exec stor-dopamine-db createdb -U dopamine dopaminestore_demo
set DATABASE_URL=postgresql+psycopg2://dopamine:dopamine_dev@localhost:5433/dopaminestore_demo
alembic upgrade head
python seed.py
python seed_demo_history.py --confirm
uvicorn app.main:app --reload
```

The backend then serves the demo database for as long as `DATABASE_URL` is set
in that console (it overrides `.env`). To remove the demo database:
`docker exec stor-dopamine-db dropdb -U dopamine dopaminestore_demo`.
