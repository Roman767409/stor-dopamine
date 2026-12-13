# Deployment to Render

Three services: **Render Postgres 17** (the database), a **Web Service** (the FastAPI backend
from the `backend/` folder) and a **Static Site** (the frontend from the `frontend/` folder).
This document has only variable names and commands. The values of secrets are entered in the
Render dashboard and are not stored anywhere in the repository.

## 1. Database (Render Postgres)

Create a PostgreSQL 17 database. Render gives two addresses:

- **Internal Database URL**: for the backend on Render;
- **External Database URL**: for commands from your computer (migrations, seeding).

Both look like `postgresql://...` (or `postgres://...`). Paste them as they are: the app and
Alembic switch the scheme to `postgresql+psycopg2://` themselves (`app/core/config.py`).

## 2. Backend (Web Service)

| Field | Value |
|---|---|
| Root Directory | `backend` |
| Runtime | Python 3 |
| Build Command | `pip install -r requirements.txt` |
| Start Command | `uvicorn app.main:app --host 0.0.0.0 --port $PORT` |
| Health Check Path | `/api/health` |

Python version: **3.12** (`requirements.txt` was checked with it, locally 3.12.10). Render uses
a newer version by default, so set the variable `PYTHON_VERSION=3.12.10`.

### Backend environment variables

| Variable | Required | Default | What it does |
|---|---|---|---|
| `DATABASE_URL` | yes | — | Database address. On Render: the Internal Database URL |
| `JWT_SECRET` | yes | — | Key that signs the JWTs and the Extras ad tokens. A long random string; changing it logs everyone out |
| `CORS_ORIGINS` | yes on Render | `http://localhost:5173,http://127.0.0.1:5173` | Frontend addresses separated by commas, without `/` at the end, e.g. `https://<frontend>.onrender.com` |
| `ACCESS_TOKEN_MINUTES` | no | `30` | Access token lifetime, minutes |
| `REFRESH_TOKEN_DAYS` | no | `7` | Refresh token lifetime, days |
| `GEMINI_API_KEY` | no | empty | Gemini key for the DopaBot AI mode. Empty: rule-based bot only |
| `GEMINI_MODEL` | no | `gemini-3.5-flash-lite` | Gemini model |
| `AI_CHAT_ENABLED` | no | `true` | Switch of the AI mode |
| `AI_CHAT_TIMEOUT_SECONDS` | no | `8` | Longest wait for the model's answer, seconds |
| `AI_CHAT_RATE_PER_MINUTE` | no | `10` | AI answers per user per minute; `0` turns the AI mode off |
| `PYTHON_VERSION` | yes on Render | — | Not read by the app; Render uses it to choose Python: `3.12.10` |

`TEST_DATABASE_URL` is only for the tests; do not set it on Render.

## 3. Migrations and initial data

Run the commands from the `backend/` folder with `DATABASE_URL` pointing at the Render database.
The easiest way is to run them from your own computer with the External Database URL. A variable
set on the command line takes precedence over `backend/.env`.

```cmd
cd backend
venv\Scripts\activate
set DATABASE_URL=<External Database URL from the Render dashboard>
alembic upgrade head
python seed.py
python seed_demo_history.py --confirm
set DATABASE_URL=
```

- `alembic upgrade head` creates and updates the tables. Run it after every deployment that has
  new migrations.
- `python seed.py` adds the catalog's categories and products. Running it again does not
  duplicate anything.
- `python seed_demo_history.py --confirm` is **optional**: 90 days of demo sales for the admin
  analytics. Audit log entries cannot be deleted, so run it only on a separate demo database,
  not on a database with real data. The script refuses to run twice.

The last line (`set DATABASE_URL=`) switches local commands back to the database from
`backend/.env`.

## 4. Frontend (Static Site)

| Field | Value |
|---|---|
| Root Directory | `frontend` |
| Build Command | `npm ci && npm run build` |
| Publish Directory | `dist` |
| Variable `VITE_API_URL` | the backend address, e.g. `https://<backend>.onrender.com` (a slash at the end does no harm) |
| Redirects/Rewrites | `/*` → `/index.html`, action **Rewrite** (so that direct addresses such as `/login` open) |

`VITE_API_URL` is built into the site during `npm run build`, so after changing it the site has
to be rebuilt. `frontend/.env.local` does not get into Git (`*.local` in `.gitignore`), so it
does not exist on Render.

## 5. Order of steps

1. Database → copy the Internal and External URLs.
2. Backend with the variables from section 2 (`CORS_ORIGINS` can be added once the frontend
   address is known).
3. Migrations and `seed.py` (section 3).
4. Frontend with `VITE_API_URL` → add its address to the backend's `CORS_ORIGINS`.
5. Check: `https://<backend>.onrender.com/api/health` returns `{"status":"ok"}`, the catalog opens
   on the site, login and registration work.

## Deployed environment

The project runs on Render, on the free plan.

| Service | Type | Region | Address |
| --- | --- | --- | --- |
| `dofme` | Static Site | none (served from a CDN) | https://dofme.onrender.com |
| `stor-dopamine-api` | Web Service (FastAPI) | Frankfurt | https://stor-dopamine-api.onrender.com (Swagger: [/docs](https://stor-dopamine-api.onrender.com/docs)) |
| `stor-dopamine` | Postgres | Frankfurt | Internal and External URL: only in the Render dashboard |

The Web Service and the database must be in the same region, otherwise the
Internal Database URL does not work.

Variables that are set (values only in the Render dashboard):

- **`stor-dopamine-api`:** `DATABASE_URL` (Internal Database URL), `JWT_SECRET`,
  `CORS_ORIGINS`, `PYTHON_VERSION`, and `GEMINI_API_KEY` if the AI mode of DopaBot
  is on. The others keep their [defaults](#backend-environment-variables).
- **`dofme`:** `VITE_API_URL` (address of `stor-dopamine-api`).

`CORS_ORIGINS` contains the address of the site, `https://dofme.onrender.com`,
without a slash at the end. If the site moves to another address, add it there,
otherwise the browser blocks every API request.

The free database expires around **12 January 2027**; see
[Free database renewal](#free-database-renewal).

## Free plan: what to know

- The server goes to sleep after 15 minutes without requests. The next request waits until the
  server wakes up (up to a minute); the catalog (`/shop`) then shows a "server is waking up"
  banner.
- There are no background jobs in the process: parcel statuses are calculated from the order's
  creation time during a request, so the server's sleep does not break them.
- The AI answer limit (`AI_CHAT_RATE_PER_MINUTE`) is kept in the memory of the process and is
  reset after a sleep or a restart.

## Free database renewal

A free Render database expires 30 days after it was created. It is then
inaccessible, and after 14 more days Render deletes it with all data (within
these 14 days it can still be upgraded to a paid plan). Free databases have no
backups. Move the data to a new free database **about 4 days before the expiry
date**: for the current one, around 8 January 2027.

**Render allows only one active free database per workspace**, so the old one has
to be deleted before the new one is created. Do not delete it until the copy has
been checked (step 3). The site does not work until step 6 is done.

All commands are for one private `cmd` window. Docker Desktop and the local
container `stor-dopamine-db` must be running: they provide `pg_dump` and
`pg_restore` 17. The addresses contain passwords, so do not save them in files.

1. **Stop the server.** Suspend `stor-dopamine-api` in the Render dashboard, so
   that nothing changes after the copy is made.

2. **Make the copy** and save it in the backup folder, outside the repository: it
   contains users' emails and password hashes.

   ```bat
   set "OLD_DATABASE_URL=<External Database URL of the old database>"
   cls
   docker exec stor-dopamine-db pg_dump "%OLD_DATABASE_URL%" -Fc --no-owner --no-acl -f /tmp/cloud.dump
   docker cp stor-dopamine-db:/tmp/cloud.dump "<backup-folder>\cloud.dump"
   ```

3. **Check the copy.** Restore it into a temporary local database and compare the
   numbers with the cloud. Both queries must give the same result:

   ```bat
   docker exec stor-dopamine-db createdb -U dopamine cloud_check
   docker exec stor-dopamine-db pg_restore -U dopamine -d cloud_check --no-owner --no-acl --clean --if-exists /tmp/cloud.dump
   set "COUNTS=SELECT (SELECT count(*) FROM users) AS users, (SELECT count(*) FROM products) AS products, (SELECT count(*) FROM orders) AS orders, (SELECT count(*) FROM audit_logs) AS audit_logs;"
   docker exec stor-dopamine-db psql "%OLD_DATABASE_URL%" -c "%COUNTS%"
   docker exec stor-dopamine-db psql -U dopamine -d cloud_check -c "%COUNTS%"
   docker exec stor-dopamine-db dropdb -U dopamine cloud_check
   ```

4. **Replace the database.** In the dashboard delete the old database
   `stor-dopamine` (this cannot be undone), then create a new one: PostgreSQL 17,
   **Frankfurt**, Free.

5. **Restore the data** into the new database:

   ```bat
   set "NEW_DATABASE_URL=<External Database URL of the new database>"
   cls
   docker exec stor-dopamine-db pg_restore -d "%NEW_DATABASE_URL%" --no-owner --no-acl --clean --if-exists /tmp/cloud.dump
   docker exec stor-dopamine-db psql "%NEW_DATABASE_URL%" -c "%COUNTS%"
   ```

   The numbers must be the same as in step 3. Migrations and `seed.py` are not
   needed: the copy already has the tables and the data.

6. **Switch the server.** In the variables of `stor-dopamine-api` replace
   `DATABASE_URL` with the **Internal** Database URL of the new database, save and
   resume the service.

7. **Check the site:** `https://stor-dopamine-api.onrender.com/api/health` answers,
   the catalog opens and an existing account can log in. The health check does not
   use the database, so it is not enough on its own.

8. **Clean up.** Delete the copy in the container, close the terminal window and
   write the new expiry date into [Deployed environment](#deployed-environment):

   ```bat
   docker exec stor-dopamine-db rm /tmp/cloud.dump
   ```
