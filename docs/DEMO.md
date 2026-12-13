# DoFme: demo script (≈ 16 minutes)

This script walks through the whole product for a presentation: the shopper
journey first, then the admin side, then the engineering guarantees (append-only
audit log and the test suite). Each step lists what to do, what the audience
should see, and the accounts and commands to use.

## Look and themes

The site uses the design from [`DESIGN.md`](DESIGN.md): glass cards, Unbounded
headings and Nunito text. Light is the default; **Dark** is in the profile menu
(person icon in the header → Theme: Light | Dark) and stays after a reload. The
first visit follows the system setting. The Winter theme from Extras (step 11)
replaces both while it is on. Every screen also works at 375 px.

## Accounts

| Account | Email | Password | Role |
| --- | --- | --- | --- |
| Shopper (registered live) | `demo@test.com` | `Demo12345` | client |
| Administrator (prepared in advance) | `admin@test.com` | `Admin12345` | admin |

**These accounts are for the local demo only.** On the deployed site use the
accounts from [Cloud demo (Render)](#cloud-demo-render).

Passwords need at least 8 characters with a letter and a digit. If
`demo@test.com` already exists from a rehearsal, use a new address such as
`demo2@test.com`.

## Preparation (before the presentation)

1. Start the database, backend and frontend as described in the
   [README](../README.md#running-locally-windows-cmd):

   ```bat
   cd backend
   docker compose up -d
   venv\Scripts\activate
   alembic upgrade head
   python seed.py
   uvicorn app.main:app --reload
   ```

   In a second terminal:

   ```bat
   cd frontend
   npm run dev
   ```

2. **Shorten the delivery simulation** so that the parcel goes through all
   statuses during the demo. In `backend/app/services/tracking_service.py`,
   change the three constants at the top of the file:

   ```python
   # Demo values (default: seconds=30, minutes=10, hours=2)
   PROCESSING_AFTER = timedelta(seconds=10)
   IN_TRANSIT_AFTER = timedelta(seconds=30)
   DELIVERED_AFTER = timedelta(seconds=60)
   ```

   `uvicorn --reload` picks up the change automatically. These are the only
   values to change, and **they must be reverted before the test step**
   (step 16), because the tests check the real thresholds.

3. **Create the admin account.** Register `admin@test.com` / `Admin12345` at
   http://localhost:5173/login, log out, then promote it:

   ```bat
   docker exec -it stor-dopamine-db psql -U dopamine -d dopaminestore -c "UPDATE users SET role='admin' WHERE email='admin@test.com';"
   ```

   Expected output: `UPDATE 1`.

4. **Sales history for the analytics (step 14).** A fresh database has only
   the few orders of the rehearsal, so the advice and the forecast would say
   "not enough data". Prepare a separate demo database with 90 days of orders
   (see the README, "Demo history"; never on the main database, the audit
   entries cannot be removed):

   ```bat
   docker exec stor-dopamine-db createdb -U dopamine dopaminestore_demo
   set DATABASE_URL=postgresql+psycopg2://dopamine:dopamine_dev@localhost:5433/dopaminestore_demo
   alembic upgrade head
   python seed.py
   python seed_demo_history.py --confirm
   ```

   Register and promote `admin@test.com` in this database as well (step 3 with
   `-d dopaminestore_demo`). For step 14, stop uvicorn and start it again in a
   console where this `DATABASE_URL` is set; to return, start it in a console
   without it.

5. Open these in advance:
   - browser tab: http://localhost:5173
   - browser tab: http://127.0.0.1:8000/docs (Swagger, as a backup)
   - terminal with `psql` for step 15:
     `docker exec -it stor-dopamine-db psql -U dopamine -d dopaminestore`
   - terminal in `backend` with the venv activated for step 16

## Cloud demo (Render)

The deployed site is https://dofme.onrender.com (Swagger:
https://stor-dopamine-api.onrender.com/docs). The [script](#script) is the same,
except for the accounts and the steps in the table below.

**Shopper.** Register live in step 2 with a new email address that has not been
used on the site before.

**Administrator. IMPORTANT:** the cloud database has no `admin@test.com` account.
That account and the password `Admin12345` work only in the local demo database.
Do not create them in the cloud: the site is public, and so is this password.
Prepare your own administrator before the presentation:

1. Register your own account on the site with a strong, unique password, then
   log out.
2. In the Render dashboard open the database and copy its **External Database
   URL**. It contains the password, so keep it only in an environment variable of
   a private terminal window: never on the projector, in a file, a chat or a
   commit.
3. Start Docker Desktop (`psql` runs in the local `stor-dopamine-db` container)
   and run in `cmd`:

   ```bat
   set "CLOUD_DATABASE_URL=<External Database URL>"
   cls
   docker exec -it stor-dopamine-db psql "%CLOUD_DATABASE_URL%"
   ```

4. In `psql`, with the email in lower case (that is how it is stored):

   ```sql
   UPDATE users SET role='admin' WHERE email='<your-admin-email>';
   ```

   Expected output: `UPDATE 1`. With `UPDATE 0` the email is wrong.
5. Exit with `\q`, close the terminal window and log in on the site again.

| Step | What is different in the cloud |
| --- | --- |
| 7. Parcel tracking | The real times apply: Processing after 30 seconds, In transit after 10 minutes, Delivered after 2 hours. To show every status, place an order at least 2 hours earlier. |
| 12, 13. Admin panel, audit log | Log in with your own administrator account; filter the log by the email registered in step 2. |
| 14. Analytics | Uses the orders of the cloud database. If it says "not enough data", show this step locally on `dopaminestore_demo`. |
| 15. Audit log in SQL | Show it on the local database, so that the cloud address never appears on the screen. |
| 16. Tests | Run locally, as in the script. |

## Before the demo

1. **10 minutes before the start** open https://dofme.onrender.com and log in, so
   that the server wakes up. The first request can take up to a minute. Open the
   shop and check that the products are there.
2. The server falls asleep again after 15 minutes without requests. If the start
   is delayed, reload the shop page every few minutes.
3. **Fallback: the local version.** If the site or the internet does not work,
   continue locally with the `dopaminestore_demo` database. Prepare it in advance
   ([Preparation](#preparation-before-the-presentation), steps 1–4) and keep it
   running during the demo. In `backend`, with the database container started:

   ```bat
   venv\Scripts\activate
   set DATABASE_URL=<local dopaminestore_demo URL from step 4>
   uvicorn app.main:app
   ```

   In a second terminal, in `frontend`:

   ```bat
   npm run dev
   ```

   Open http://localhost:5173. Here the accounts from [Accounts](#accounts) apply.

## Script

### 1. Idea (≈ 30 s)

**Do:** Open the home page.

**Say:** "DoFme is a shopping simulator for mindful shopping. You go
through the whole buying experience with virtual Dopamine Points. Every
purchase counts as real money saved."

**Language (≈ 15 s):** In the header, click **PL**, then **UA**, then back to
**EN** (on a phone the switch is in the ☰ menu). The whole interface changes
at once, without a reload, and amounts follow the language (`100,000 DP` in
English, `100 000 DP` in Polish and Ukrainian). Reload the page: the chosen
language stays. Continue the demo in English.

### 2. Registration (≈ 40 s)

**Do:** Go to **Login → register**, enter `demo@test.com` / `Demo12345`.

**Expect:** You are signed in, and the header shows the balance
**100,000 DP**.

**Optional:** Register the same email in upper case (`DEMO@TEST.COM`). The
form shows that the email is already registered, because emails are unique
regardless of case.

**Recommendations (≈ 40 s):** Open the home page and scroll down to the block
above the footer. The new account has no history, so it is titled **Popular
right now**: the best-selling products of the last 30 days (or the newest
ones, "New in the store"). Click the heart on one card, e.g. a product from
**Home**.

**Expect:** About a second later the title changes to **Recommended for you**
without a page reload. The cards are other products of the same category with
a small gray line "Because you liked Home"; the liked product itself is not
shown. **PL** and **UA** translate the title and the reasons at once. After
the purchase in step 6 the home page shows "Because you bought from …" for
that category.

**Say:** "These are fixed rules, not machine learning: popularity over 30 days
and category points 3 for a purchase, 2 for favorites or comparison, 1 for the
cart. Favorites, comparison and cart live in the browser, so the page sends
their product ids to the API."

### 3. Catalog and search (≈ 1 min)

**Do:** Open **Shop**. Type `lamp` or `mug` in the search box, then pick a
category (e.g. Electronics) and change the sorting.

**Expect:** The list narrows to matching products. Filtering, search and
sorting are done by the API (`GET /api/products?q=…&category=…&sort=…`).

**Translated names (≈ 20 s):** With the Electronics filter still on, click
**PL**, then **UA** in the header. Product titles and the category names in
the filter change at once (`Wireless headphones` → `Słuchawki bezprzewodowe`
→ `Бездротові навушники`), the selected category stays, and the page does not
reload. Search works in any language: `słuchawki` or `навушники` finds the
same product. Switch back to **EN**.

### 4. Product comparison (≈ 1 min)

**Do:** In **Shop**, type `laptop` in the search box and press **Compare** on
"Orvelin Air 14 laptop" and "Kryden Force 16 laptop". Point out the seller
under each title ("Sold by HomeNest", "Sold by TechHub"), the counter at the
scales icon in the header and the bar at the bottom (`2/4`). Press **Compare**
in the bar.

**Expect:** A side-by-side table: price, category, seller, description and the
specifications in the same order for both laptops. **Lowest price** is at
Orvelin (18,900 DP).

**Do:** Tick **Show only differences**.

**Expect:** The **Category** row disappears, because it is the same for both.

**Do:** Click **PL**, then **UA**, then back to **EN**. Reload the page.

**Expect:** Titles, labels and values follow the language without a reload
(`6 cores, 3.0 GHz` → `6 rdzeni, 3,0 GHz` → `6 ядер, 3,0 ГГц`). After the
reload the comparison is still there; only the product ids are kept in the
browser.

**Optional:** Go back to the shop and add two pairs of sunglasses. A fifth
product is refused with "You can compare up to 4 products". Finish with
**Clear all** on the comparison page.

**Say:** "Sellers and specifications are two columns of the products table, so
the schema still has seven tables. Sellers are simulated."

### 5. Cart (≈ 40 s)

**Do:** Open a product (e.g. "Smartwatch", 6 900 DP) and add it to the
cart. Add a second product, then open **Cart** and change a quantity.

**Expect:** The cart shows the items, the total and **Your balance**. If the
total exceeded the balance, the cart would show **Not enough DP**.

**Optional:** Switch to **PL** on the cart page: the titles in the cart follow
the language too, then switch back to **EN**.

### 6. Checkout (≈ 1 min)

**Do:** Click checkout, fill in the shipping address and the test card form,
and place the order.

**Expect:** An **Order created** screen with a tracking number
(`DS-` + 10 characters), the total and the **New balance**.

**Say:** "The card form never leaves the browser; the backend receives only
product ids, quantities and the address. Prices are recalculated on the
server, and the whole checkout is one ACID transaction: the balance debit,
the order, its lines and the audit entry are saved together or not at all.
The `Idempotency-Key` header guarantees that a double click or a network
retry never charges twice."

### 7. Parcel tracking (≈ 1 min)

**Do:** Click the tracking number, or open **Track parcel** and paste it.

**Expect:** A four-step timeline. With the demo thresholds from the
preparation section, the status moves Created → Processing (10 s) →
In transit (30 s) → Delivered (60 s). The page refreshes every 5 seconds on
its own.

**Say:** "There is no background job. The status is calculated from the time
since the order was created, and it is saved when it moves forward, so it
never goes back. In production the steps are 30 seconds, 10 minutes and
2 hours."

### 8. Savings dashboard (≈ 40 s)

**Do:** Open the **Dashboard**.

**Expect:** Total saved equal to the order total, the current balance, the
order statistics, spending by category, a 30-day chart and the comparison of
the last 7 days with the previous 7 days.

### 9. DopaBot chat assistant (≈ 1 min)

**Do:** Open the 💬 button in the bottom-right corner. Click the quick
buttons **What's my balance?**, **Where is my parcel?** and **Give me a tip**,
then type `I want to buy a new phone`.

**Expect:**

- The balance reply shows the real balance, e.g. `86 200 DP`.
- The parcel reply shows the tracking number from step 6, the total, the
  item count and the current status.
- A tip against impulse buying (the same question always gets the same tip).
- For the phone: three reflective questions, the 24-hour rule and a
  suggestion to put the phone in this simulator's cart instead.
- Each answer offers new quick buttons.
- Under each answer a small grey caption says **Quick answer** (the
  rule-based bot) or, with a Gemini key in `backend/.env`, **AI answer
  (Gemini)** for questions such as `Do you have headphones?`.
- With a Gemini key the AI answers the tip and phone questions in its own words,
  so expect a different text there. Balance, savings and parcel questions always
  get a **Quick answer**.

**Languages (≈ 20 s):** Switch the interface to **PL** and click
**Jakie mam saldo?**: the answer and the new quick buttons are in Polish.
Then type `What is my balance?`: the bot answers in English, because the reply
follows the language of the message (Ukrainian questions such as
`Який мій баланс?` get Ukrainian answers). A neutral message such as `ok` gets
the interface language. Switch back to **EN**.

**Say:** "DopaBot has two modes. In the rules mode it matches keywords in
English, Polish and Ukrainian and answers from templates and the user's own data.
In the AI mode Google's Gemini model answers; if it is unavailable, the rules take
over. The model gets only public catalog data and the text of the conversation:
the question and up to six earlier messages. Emails, tracking numbers, tokens and
the DP amounts in earlier bot answers are masked. Questions about the balance,
savings or orders are always answered by the rules. We do not store the chat
history: reload the page and it is gone."

### 10. Balance reset (≈ 30 s)

**Do:** Open **Profile → Reset balance to 100,000 DP** and confirm.

**Expect:** The balance returns to **100,000 DP**, while total saved stays
the same. Resetting again is refused because the balance is already at the
starting amount (`NOTHING_TO_RESET`).

### 11. Extras: ad, test payment, winter theme (≈ 1.5 min)

**Do:** Open **Extras** in the header. Point at the "Demo: no real money is
charged" note.

1. **Ad:** click **Watch ad**. Wait for the countdown, then click
   **Get 1,000 DP**. Open the ad again and press `Esc` before the end.
2. **Test payment:** on **1,000 DP for €2.00** click **Buy**. Type
   `4242 4242 4242 4242`, `12/30` and `123`, then **Pay €2.00**.
3. **Winter theme (€5.00):** click **Buy**, pay with the same test card
   (**Pay €5.00**), then click **Turn on**. Open
   **Shop**, then come back and click **Turn off**.

**Expect:**

- The ad shows a placeholder with "Your ad could be here", a progress bar
  and a 5-second countdown; the button stays disabled until it ends. The balance in the
  header grows by 1,000 DP and the card shows "Ads left today: 2 of 3". The
  ad closed early gives nothing.
- The payment dialog has a "Test payment: no real money, card data is not
  stored or sent" banner. Another card number is refused on the page. After
  paying, the header balance grows by 1,000 DP. In DevTools → Network the
  purchase request has no body, only an `Idempotency-Key` header.
- The theme dialog says "Winter theme for €5.00". After paying, the
  balance stays the same and the card shows **Owned**, then **Active**.
- After **Turn on** every page turns cold blue-white with light snowfall;
  it stays after a reload, and **Turn off** or logging out brings back the
  Light or Dark look chosen in the profile menu.

**Say:** "Extras is a simulation of how apps make money: an in-app purchase,
a rewarded ad and a paid cosmetic item. Nothing real is charged, the card
form never leaves the browser, and none of it counts as savings."

### 12. Admin: product management (≈ 1 min)

**Do:** Log out, log in as `admin@test.com` / `Admin12345` and open
**Admin panel** in the header menu. In **Products**, add a product (e.g.
"Demo Speaker", 1 200 DP). In the **Translations** block fill the titles
`Demo Speaker` (English), `Głośnik demo` (Polski) and `Демо-колонка`
(Українська). Switch the header to **PL** and back: the table shows the
Polish title. Then edit its price, fill in the optional **Seller** and
deactivate it.

**Expect:** The product appears in the table and then becomes inactive. In
the Shop tab it is no longer visible. Deactivation is a soft delete, so past
orders keep their reference. The edit form always shows the base title plus
the translations, whatever the UI language.

**Optional:** Show that the demo shopper cannot open `/admin` (the API
returns 403 `FORBIDDEN` for the client role).

### 13. Admin: audit log (≈ 1 min)

**Do:** Open **Logs**. Filter by action `PRODUCT_UPDATED`, expand
**Details**, then filter by actor `demo@test.com`.

**Expect:** `PRODUCT_CREATED`, `PRODUCT_UPDATED` (with old and new price and seller) and
`PRODUCT_DELETED` by `admin@test.com`. For the shopper you see
`ORDER_CREATED`, `BALANCE_RESET` and the Extras actions with readable
lines, e.g. "Ad reward: +1,000 DP" or "Theme changed: Classic → Winter". Each entry has the actor email, the
entity, JSON details and a request id.

### 14. Admin: analytics (≈ 2.5 min)

Use the backend on `dopaminestore_demo` (preparation step 4).

1. **Period.** **Do:** Open **Analytics**; it starts with the last 30 days
   compared with the 30 days before. Click **7 days**, then **90 days**, then
   back to **30 days**. **Expect:** six KPI cards (orders, revenue, units,
   average order, buyers, profit) with an arrow and a signed percent against
   the previous period; the profit card says which share of the revenue has a
   known cost. Untick **Compare with the previous period**: the changes and the
   dashed gray line disappear.
2. **Chart with a forecast.** **Do:** Keep **Revenue**, leave **Forecast** on
   and choose **30 days**. Hover the chart, then press Tab to focus it and use
   the arrow keys. **Expect:** a dashed green forecast line with a light band
   (the likely range) after the last real day, and the sentence under the
   chart: trend plus the difference between weekdays, "an estimate, not a
   guarantee". **Show as table** lists the same numbers. **Say:** "No chart
   library and no machine learning: a straight-line trend over four weeks plus
   one coefficient per weekday, computed on the server in plain Python."
3. **Advice.** **Expect:** cards grouped into "Needs attention",
   "Opportunities" and "Good to know": the smartwatch is falling, the Voltrin
   power bank sells a lot but earns little (thin margin), the Ombrelis
   sunglasses have no sales, the Veltano sunglasses grow ("Consider ordering
   more stock: sales grew by …"), and the Amberlune perfume earns well per unit
   but sells rarely. The other ~145 products of the catalog sell steadily, so
   they add no false alarms. **Do:** Switch to **PL** and **UA**: the advice and the product
   names change language. Click a product name: it opens its shop page.
4. **Products.** **Do:** Click the **Revenue** header twice (descending, then
   ascending), open **Worst** and **No sales**, then click **Home** in the
   "Revenue by category" legend. **Expect:** the table follows (sorting is done
   by the server), with profit, margin, growth arrows and ABC badges; the
   category filter narrows it to home products.
5. **Purchase plan and Extras.** **Expect:** "Demand for the next 30 days"
   with a suggested stock for the top 5 products, and the simulated Extras
   income (EUR from DP packs, DP given for ads).
6. **Export.** **Do:** Click **Products CSV**. **Expect:** a file
   `analytics-products-<from>_<to>.csv` that opens in Excel with correct
   Cyrillic and Polish letters. **Do:** Open **Logs**: the first entry is
   "Analytics exported to CSV: products · … · N rows".
7. **Cost price.** **Do:** In **Products**, edit any product. **Expect:** the
   optional **Cost price** field "visible only to administrators"; the list
   shows the margin under the price.

### 15. The audit log cannot be changed, even with SQL (≈ 1 min)

**Do:** In the prepared `psql` terminal:

```sql
SELECT id, action, actor_email, created_at
FROM audit_logs ORDER BY id DESC LIMIT 5;

UPDATE audit_logs SET action = 'HACKED'
WHERE id = (SELECT max(id) FROM audit_logs);

DELETE FROM audit_logs WHERE id = (SELECT max(id) FROM audit_logs);

TRUNCATE audit_logs;
```

**Expect:** The `SELECT` shows the latest entries. Each of the three changes
fails with:

```text
ERROR:  audit_logs is append-only
```

**Say:** "Database triggers block UPDATE, DELETE and TRUNCATE. History can
only be added to, never rewritten, not even by someone with direct database
access to the app's tables."

Exit with `\q`.

### 16. Automated tests (≈ 1 min)

**Do:** First **revert the demo thresholds** in
`backend/app/services/tracking_service.py` back to
`seconds=30`, `minutes=10`, `hours=2`. Then, in the `backend` terminal with
the venv activated:

```bat
pytest -q
```

**Expect:** `715 passed` in a few minutes.

**Say:** "The tests run on a separate database, `dopaminestore_test`, which
is recreated on every run; the dev data you just saw is never touched. They
cover auth and token rotation, checkout, idempotency, RBAC, the audit log and
a race test: two parallel purchases that the balance can cover only once give
exactly one success and one `INSUFFICIENT_FUNDS`."

## If something goes wrong

| Problem | Fix |
| --- | --- |
| The site shows network errors | Check that uvicorn is running on port 8000 and that `docker ps` lists `stor-dopamine-db`. |
| The catalog is empty | Run `python seed.py` in `backend`. |
| No **Admin panel** link after the `UPDATE` | Log out and log in again as `admin@test.com`. |
| The parcel stays in Created | Check that the demo thresholds were saved and uvicorn reloaded. |
| Tracking tests fail in step 16 | The demo thresholds are still in `tracking_service.py`; revert them. |
