# Деплой на Render

Три сервіси: **Render Postgres 17** (база), **Web Service** (бекенд FastAPI з теки `backend/`)
і **Static Site** (фронтенд із теки `frontend/`). Тут лише назви змінних і команди. Значення
секретів вводяться в панелі Render і ніде в репозиторії не зберігаються.

## 1. База (Render Postgres)

Створи базу PostgreSQL 17. Render дає дві адреси:

- **Internal Database URL** — для бекенда на Render;
- **External Database URL** — для команд з твого комп'ютера (міграції, наповнення).

Обидві мають вигляд `postgresql://...` (або `postgres://...`). Вставляй їх як є: застосунок і
Alembic самі переводять схему на `postgresql+psycopg2://` (`app/core/config.py`).

## 2. Бекенд (Web Service)

| Поле | Значення |
|---|---|
| Root Directory | `backend` |
| Runtime | Python 3 |
| Build Command | `pip install -r requirements.txt` |
| Start Command | `uvicorn app.main:app --host 0.0.0.0 --port $PORT` |
| Health Check Path | `/api/health` |

Версія Python: **3.12** (з нею перевірено `requirements.txt`, локально 3.12.10). Render за
замовчуванням бере новішу версію, тому задай змінну `PYTHON_VERSION=3.12.10`.

### Змінні середовища бекенда

| Змінна | Обов'язкова | За замовчуванням | Що робить |
|---|---|---|---|
| `DATABASE_URL` | так | — | Адреса бази. На Render — Internal Database URL |
| `JWT_SECRET` | так | — | Ключ підпису JWT і рекламних токенів Extras. Довгий випадковий рядок; зміна ключа розлогінює всіх |
| `CORS_ORIGINS` | так на Render | `http://localhost:5173,http://127.0.0.1:5173` | Адреси фронтенду через кому, без `/` у кінці, наприклад `https://<frontend>.onrender.com` |
| `ACCESS_TOKEN_MINUTES` | ні | `30` | Час життя access-токена, хвилини |
| `REFRESH_TOKEN_DAYS` | ні | `7` | Час життя refresh-токена, дні |
| `GEMINI_API_KEY` | ні | порожньо | Ключ Gemini для AI-режиму DopaBot. Порожньо — лише бот на правилах |
| `GEMINI_MODEL` | ні | `gemini-3.5-flash-lite` | Модель Gemini |
| `AI_CHAT_ENABLED` | ні | `true` | Вимикач AI-режиму |
| `AI_CHAT_TIMEOUT_SECONDS` | ні | `8` | Найдовше очікування відповіді моделі, секунди |
| `AI_CHAT_RATE_PER_MINUTE` | ні | `10` | AI-відповідей на користувача за хвилину; `0` вимикає AI-режим |
| `PYTHON_VERSION` | так на Render | — | Не читається застосунком; Render за нею обирає Python: `3.12.10` |

`TEST_DATABASE_URL` потрібна лише для тестів, на Render її не задавати.

## 3. Міграції й початкові дані

Команди запускаються з теки `backend/`, `DATABASE_URL` указує на базу Render. Найпростіше
запускати їх зі свого комп'ютера з External Database URL. Змінна, задана в командному рядку,
має перевагу над `backend/.env`.

```cmd
cd backend
venv\Scripts\activate
set DATABASE_URL=<External Database URL з панелі Render>
alembic upgrade head
python seed.py
python seed_demo_history.py --confirm
set DATABASE_URL=
```

- `alembic upgrade head` — створює й оновлює таблиці. Запускати після кожного деплою, у
  якому є нові міграції.
- `python seed.py` — категорії й товари каталогу. Повторний запуск нічого не дублює.
- `python seed_demo_history.py --confirm` — **необов'язково**: 90 днів демо-продажів для
  адмін-аналітики. Записи журналу аудиту видалити неможливо, тому запускати лише на окремій
  демо-базі, а не на базі зі справжніми даними. Двічі скрипт не запуститься.

Останній рядок (`set DATABASE_URL=`) повертає локальні команди до бази з `backend/.env`.

## 4. Фронтенд (Static Site)

| Поле | Значення |
|---|---|
| Root Directory | `frontend` |
| Build Command | `npm ci && npm run build` |
| Publish Directory | `dist` |
| Змінна `VITE_API_URL` | адреса бекенда, наприклад `https://<backend>.onrender.com` (слеш у кінці не заважає) |
| Redirects/Rewrites | `/*` → `/index.html`, дія **Rewrite** (щоб відкривались прямі адреси на зразок `/login`) |

`VITE_API_URL` вшивається в збірку під час `npm run build`, тому після її зміни треба
перезібрати сайт. `frontend/.env.local` у Git не потрапляє (`*.local` у `.gitignore`), тож на
Render його немає.

## 5. Порядок

1. База → скопіювати Internal і External URL.
2. Бекенд зі змінними з п. 2 (`CORS_ORIGINS` можна дописати, коли буде адреса фронтенду).
3. Міграції й `seed.py` (п. 3).
4. Фронтенд із `VITE_API_URL` → його адресу внести в `CORS_ORIGINS` бекенда.
5. Перевірка: `https://<backend>.onrender.com/api/health` повертає `{"status":"ok"}`, на сайті
   відкривається каталог, працюють вхід і реєстрація.

## Безкоштовний план: що варто знати

- Сервер засинає після 15 хвилин без запитів. Перший запит після цього чекає, поки сервер
  прокинеться (до хвилини); у каталозі (`/shop`) тоді з'являється банер «сервер прокидається».
- Фонових задач у процесі немає: статуси посилок рахуються з часу створення замовлення під час
  запиту, тож сон сервера їх не ламає.
- Ліміт AI-відповідей (`AI_CHAT_RATE_PER_MINUTE`) зберігається в пам'яті процесу й
  обнуляється після сну або перезапуску.
