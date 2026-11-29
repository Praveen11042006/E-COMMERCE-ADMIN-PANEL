# E-Commerce Admin Panel

A full-stack e-commerce **admin + customer** application: a Spring Boot REST API secured
with JWT, a React single-page front end, and an analytics layer with four small ML
features (RFM segmentation, product recommendations, sales forecasting/demand prediction
and order risk triage).

The project is built as a learning and portfolio application. It is **not deployed to
production or staging**, and it makes no claim of production readiness — the limitations
section below lists what is intentionally unfinished.

- **Frontend:** React 19 + Vite + Tailwind CSS + Axios + React Router + Recharts
- **Backend:** Java 17 + Spring Boot 3.4 + Spring Security + JWT + Spring Data JPA
- **Database:** MySQL (H2 for tests and the demo)

See [`DOCUMENTATION.md`](./DOCUMENTATION.md) for architecture, API reference, data model,
ML methodology and limitations.

## Feature highlights

Everything below is implemented in this repository and covered by the test suite.

**Customer**
- Browse a server-paginated, searchable, category-filtered catalogue.
- Place orders with server-side stock checks, coupon validation and totals recomputed
  from database prices; cancel an order and have stock restored in the same transaction.
- Pay through a **mock payment gateway** (no real money, no external provider) and
  download a JSON invoice.
- Manage their own orders and profile; `/admin/*` routes are blocked for `USER` accounts.

**Admin**
- Product CRUD with Bean Validation, image URLs, pagination, search and KPI stats.
- Order management: filters, pagination, status updates, cancellation, deletion and
  streamed CSV export.
- User management and coupon management (percentage/fixed, minimum order, expiry).
- Analytics dashboard: KPI cards, revenue/order trends, category sales and inventory,
  aggregated in SQL rather than in the browser.
- ML insights: RFM segments, recommendations, forecast, demand prediction and order
  risk triage — all deterministic heuristics, documented as such, with explicit
  `INSUFFICIENT_DATA` responses when history is too short.

**Engineering**
- Stateless JWT authentication with role-based access control enforced on the server
  (`SecurityConfig` URL rules plus method-level `@PreAuthorize`); ownership always comes
  from the token, never from the request body.
- Login brute-force protection returning `429` with `Retry-After`.
- Explicit Spring profiles: the base profile has **no** database defaults and never
  changes the schema; `prod` refuses to start without real configuration.
- Exception handling via `GlobalExceptionHandler`, returning consistent JSON errors.

## Demo

The recommended demo runs entirely on an **isolated in-memory H2 database** with a
seeded fixture dataset — no MySQL, no Docker, no `.env` file and no credentials. It
needs JDK 17+, Maven and Node.js.

```bash
# terminal 1 — backend on :8080 with the `e2e` profile (H2 in memory)
node reactapp/e2e/start-backend.mjs

# terminal 2 — frontend on :5173
cd reactapp && npm ci && npm run dev
```

Then open <http://localhost:5173> and sign in with the **test fixtures** declared in the
repository (`springapp/src/test/java/com/examly/springapp/e2e/E2ESeedData.java`):

| Role | Email | Password |
|---|---|---|
| ADMIN | `admin@e2e.test` | `Admin@12345` |
| USER | `customer@e2e.test` | `Customer@12345` |

These accounts and the 14 demo products plus one delivered order exist only in memory
under the `e2e` profile; restarting the backend resets them.

Full instructions — prerequisites, a timed ten-minute demo script, troubleshooting,
recovery and the Docker/MySQL alternatives — are in **[`DEMO_RUNBOOK.md`](./DEMO_RUNBOOK.md)**.

> **Two limitations to state openly in a demo:**
> 1. **Payments are mocked.** `/api/payments` simulates a successful payment; no gateway
>    is contacted and no card data exists anywhere in the project.
> 2. **There is no first-admin bootstrap.** `POST /auth/register` always creates a
>    `USER`, and `POST /auth/register/admin` requires an existing admin token. A fresh
>    MySQL database therefore has no admin account; promoting one manually is documented
>    in [`DEMO_RUNBOOK.md` §9](./DEMO_RUNBOOK.md). The isolated H2 demo avoids this
>    because its fixtures are seeded by test code.

## Screenshots

Genuine captures of the running application against the isolated H2 `e2e` demo
dataset (1440×900 at 2× pixel density). Nothing is mocked up or retouched; the
only data is the seeded fixture set described above.

**Login** — the only unauthenticated page.
![Login page](docs/screenshots/01-login.png)

**Admin landing** — the admin shell with the product-inventory KPIs. Note that
`/admin` currently redirects to `/admin/products`, so there is no separate
overview dashboard route; this view *is* the admin landing page.
![Admin dashboard](docs/screenshots/02-admin-dashboard.png)

**Products** — the same page with **Filters & Search** expanded: free-text search,
category filter, sort selector, server-side pagination and the 14 seeded products.
![Products page](docs/screenshots/03-products.png)

**Orders** — order KPIs, search and status filters, and the single seeded
`DELIVERED` order with its line items.
![Orders page](docs/screenshots/04-orders.png)

**Analytics** — KPI cards and the order-activity heatmap, aggregated in SQL.
![Analytics dashboard](docs/screenshots/05-analytics.png)

**Insights** — linear-regression sales forecast with MAE/RMSE/MAPE, RFM customer
segments, demand prediction and order-risk triage.
![ML insights](docs/screenshots/06-insights.png)

> **Known UI issue:** the Analytics page formats money with `$` while Orders,
> Products and Insights use `₹`. All amounts are INR; this is a cosmetic
> inconsistency carried over from development and has not been fixed.

## Documentation

| Document | What it covers |
|---|---|
| [`DOCUMENTATION.md`](./DOCUMENTATION.md) | Architecture, API reference, data model, ML methodology, limitations |
| [`DEMO_RUNBOOK.md`](./DEMO_RUNBOOK.md) | Copy-paste demo: H2 setup, seeded accounts, 10-minute script, troubleshooting |
| [`PLACEMENT_PROJECT_GUIDE.md`](./PLACEMENT_PROJECT_GUIDE.md) | One-minute intro, three-minute technical explanation, resume bullets, honest limitations |
| [`VIVA_PREPARATION.md`](./VIVA_PREPARATION.md) | Beginner-friendly Q&A across Spring Boot, React, REST, JWT/RBAC, transactions, testing and Docker |

## Verification

Last verified on **28 November 2026** against commit `9676abf`:

| Check | Result |
|---|---|
| Backend test suite (`./mvnw test`, H2, no MySQL) | **229 tests / 35 classes**, 0 failures, 0 errors, 0 skipped |
| Frontend test suite (`npm run test:run`) | **66 tests / 16 files**, all passing |
| ESLint (`npm run lint`) | Clean, no findings |
| Production build (`npm run build`) | Successful (Vite 7, 2530 modules) |
| Demo path | Backend `e2e` profile `UP` on :8080, frontend on :5173, end-to-end checks passed |

Playwright end-to-end specs are configured but are not part of the numbers above. The
commands that reproduce every number are in **Tests** below. GitHub Actions
(`.github/workflows/quality.yml`) runs both suites, the lint pass and the production
build on every push and pull request; it performs no deployment.

## Backend setup (`springapp`)

There is **no implicit database configuration**. The base profile has no default
`DB_URL`, so the application fails fast at startup unless `DB_URL`, `DB_USERNAME`
and `DB_PASSWORD` are supplied explicitly — it can never silently connect to (or
mutate) a local `ecom` database. The base profile also never changes the schema
(`ddl-auto=validate`).

Run the test suite (in-memory H2, no MySQL required):
```bash
./mvnw clean test
```

### Local development profile

`dev` is the explicit local-development profile. It lets Hibernate create/update
the schema, so point it at a **disposable** development database — never at a
populated one:
```bash
export SPRING_PROFILES_ACTIVE=dev
export DB_URL="jdbc:mysql://localhost:3306/ecom_dev"
export DB_USERNAME=<local-user>
export DB_PASSWORD=<local-password>
./mvnw spring-boot:run   # API on :8080
```
Optional local overrides: `JWT_SECRET` (a 32+ char secret; a dev-only fallback
is used when unset), `JWT_EXPIRATION_MS`, `APP_CORS_ORIGINS`, `PORT`.

### Production configuration

Start the backend with `SPRING_PROFILES_ACTIVE=prod`. The production profile
does not provide fallback values and requires all of the following runtime
environment variables: `DB_URL` (a `jdbc:mysql:` URL), `DB_USERNAME`,
`DB_PASSWORD`, `JWT_SECRET` (at least 32 UTF-8 bytes), and
`APP_CORS_ORIGINS` (one or more comma-separated explicit HTTPS origins).
Startup rejects blank values, wildcard/null/local origins, HTTP origins, and
malformed origins. Provide these values through the deployment secret manager
or runtime environment; do not put them in Dockerfile instructions or frontend
`VITE_*` variables.

## Frontend setup (`reactapp`)

A committed `package-lock.json` is present, so install with `npm ci` to get the
exact dependency tree (use `npm install` only when deliberately changing
dependencies):
```bash
cd reactapp
npm ci
npm run dev      # dev server
npm run lint     # ESLint
npm run build    # production build
npm run test:run # Vitest
```

The API base URL comes from `VITE_API_BASE_URL` (`src/utils/api.js`), falling back to
`http://localhost:8080` when unset. An explicitly empty value makes requests
same-origin, which is how the Docker image is built (nginx proxies `/api` and `/auth`).

## Health endpoint

The backend exposes `GET /actuator/health` (unauthenticated, no details). With
`management.endpoint.health.probes.enabled=true` the liveness and readiness groups
are also available at `/actuator/health/liveness` and `/actuator/health/readiness`.
Only the health endpoint is exposed; every other actuator endpoint is not published.

## Docker (local full-stack demo)

```bash
cp .env.example .env     # then set strong DB passwords and a 32+ char JWT_SECRET
docker compose up --build
# frontend: http://localhost:3000  (nginx serves the SPA and proxies the API)
docker compose down      # add -v to also drop the MySQL volume
```

`docker-compose.yml` runs MySQL with a named volume, waits for the database health
check before starting the backend, and waits for the backend health check before
starting the frontend. The backend runs the `docker` Spring profile, which is a
**demo profile only**: it lets Hibernate create the schema on an empty volume.
MySQL is not published to the host and no credentials are embedded in the images.

A fresh Docker volume also has **no admin account** (see the limitation above), so
use the H2 demo path or [`DEMO_RUNBOOK.md` §9](./DEMO_RUNBOOK.md) before relying on it.

Production must run the backend with `SPRING_PROFILES_ACTIVE=prod`, where Hibernate
is `validate`-only, Flyway is disabled, and configuration is supplied entirely
through the environment.

## Roles

- **ADMIN** – manage products, orders, users, coupons, and view analytics/ML insights.
- **USER** – browse products, view recommendations, place/cancel own orders, view profile.

Customer accounts are created via registration. Admin accounts can only be created by an
existing admin (`POST /auth/register/admin`), and no bootstrap admin is seeded in
application code.

## Limitations

Stated plainly, because they are real:

- **Payments are mocked** — no payment provider, no card handling, no refunds.
- **No first-admin bootstrap** — a fresh relational database needs a manual promotion
  step; the demo sidesteps this with seeded H2 fixtures.
- **ML "insights" are deterministic heuristics**, not trained models; they return
  `INSUFFICIENT_DATA` when history is too short.
- **Not deployed** — no production or staging environment exists for this project, and
  no staging readiness is claimed. Phase 14 (staging database) remains deferred and
  blocked, and Phase 17 (release) remains blocked.
- **Inconsistent currency formatting** — Analytics renders `$` where the rest of the UI
  renders `₹`, although all amounts are INR.
- **`DOCUMENTATION.md` is slightly stale** in one count and in its endpoint summary; the
  authoritative counts are in **Verification** above.

## Tests

```bash
cd springapp && ./mvnw test     # H2 only; no MySQL required
cd reactapp  && npm run test:run && npm run lint && npm run build
```

GitHub Actions (`.github/workflows/quality.yml`) runs both suites, the ESLint pass and
the production Vite build on every push and pull request. It performs no deployment
and never touches a database or migration.

## License

This project is licensed under the MIT License. See the [LICENSE](./LICENSE) file for details.
