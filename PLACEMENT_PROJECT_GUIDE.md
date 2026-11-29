# Placement Project Guide — E-Commerce Admin Panel

Interview-ready material built **only** from what this repository actually contains.
Nothing here claims a metric, user count, deployment or personal contribution that the code does not support.

---

## 1. One-minute introduction

> "I built a full-stack e-commerce admin and customer application. The frontend is a React 19 single-page app built with Vite and Tailwind; the backend is a Spring Boot 3.4 REST API on Java 17 with Spring Security and JWT; data is stored in MySQL, with an in-memory H2 database for tests and demos.
>
> The application has two roles. Customers browse a paginated catalogue, place orders with server-side stock checks and coupon validation, pay through a mock gateway, download invoices, and manage their own orders. Admins manage products, orders, users and coupons, and get an analytics dashboard plus four small ML features: RFM customer segmentation, product recommendations, sales forecasting and demand prediction, and order risk triage.
>
> The parts I would highlight technically are the transactional checkout that cannot oversell stock, the JWT-based role and ownership enforcement, server-side pagination and streamed CSV export, and a test suite of 229 backend and 66 frontend tests that runs in GitHub Actions."

Adjust the "I built" wording to match your real contribution.

---

## 2. Three-minute technical explanation

### 2.1 Architecture

```
Browser (React 19 SPA, Vite, Tailwind, React Router, Recharts)
        │  Axios, Bearer <JWT>
        ▼
Spring Security filter chain  →  JwtAuthFilter (validates token, sets ROLE_*)
        ▼
REST controllers (13)          →  DTO validation (@Valid, Bean Validation)
        ▼
Services (@Transactional)      →  business rules, stock, coupons, totals, ML
        ▼
Spring Data JPA repositories   →  entities (7) + JPQL/fetch joins
        ▼
MySQL 8 (production) / H2 (tests, e2e demo)
```

**Request flow example — placing an order:**

1. `POST /api/orders` with `customerName`, `customerEmail`, `shippingAddress`, `orderItems[]`, optional `couponCode`.
2. The JWT identifies the caller; the service resolves ownership from the token's `userId`, never from the request body.
3. Inside **one** `@Transactional` method the service validates quantities, loads products with a **pessimistic write lock**, verifies stock, deducts it exactly once, recomputes every price from database values, validates and applies the coupon, then persists `Order` + `OrderItem` rows.
4. Failure at any step rolls the whole transaction back — no partial stock deduction, no orphan order.
5. `201 Created`; cancellation and admin deletion restore stock in the same transactional style.

### 2.2 Frontend structure

- `src/App.jsx` lazily loads `AdminDashboard` and `UserDashboard`, so the login page does not download Recharts or the admin pages.
- Each dashboard owns its nested routes (`/admin/products`, `/admin/orders/:id`, `/user/place-order`, …).
- `PrivateRoute` checks the stored role before rendering; the backend enforces the same rule independently, so a forged client route gains nothing.
- `src/utils/api.js` is a single Axios instance: request interceptor adds the JWT, response interceptor clears the session and redirects on 401.

### 2.3 Backend structure

- `controller` (13) — thin HTTP layer; `dto` — validated request/response shapes; `service` — business logic; `repository` — Spring Data JPA; `model` — 7 entities (User, Product, Order, OrderItem, Coupon, Payment, AuditLog); `config` — security, CORS, production-config validator, Flyway safety guard; `utils` — JWT, filter, rate limiter.
- Profile separation is deliberate: the base profile has **no** database defaults and never changes schema (`ddl-auto=validate`); `dev` opts into `update` for a disposable database; `prod` validates and refuses to start without `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, a 32+ byte `JWT_SECRET` and explicit HTTPS `APP_CORS_ORIGINS`; `docker` is an explicit demo profile; tests and the demo use H2.

### 2.4 Data model

`User 1—* Order 1—* OrderItem *—1 Product`, `Order *—0..1 Coupon` (soft link via `couponCode`), `Order 1—* Payment`, plus `AuditLog` as an append-only trail. `Order.userId` is a nullable FK so pre-existing rows remain valid.

---

## 3. Verified features (each traceable to code)

| Feature | Where |
|---|---|
| Login, JWT issuance, `/auth/me` | `AuthenticationController`, `JwtUtil`, `JwtAuthFilter` |
| Customer self-registration (always `USER`) | `POST /auth/register` |
| Admin-only admin creation | `POST /auth/register/admin` + `@PreAuthorize` |
| Product CRUD, filters, search, `/paged`, `/stats` | `ProductController` |
| Order create/list/paged/my/status/cancel/delete | `OrderController` |
| Streamed CSV export of filtered orders | `GET /api/orders/export` (`StreamingResponseBody`) |
| User management (list/paged/update/delete) | `UserController` |
| Coupons: server-side validate + admin CRUD | `CouponController`, `CouponService` |
| Mock payments + JSON invoice | `PaymentController`, `PaymentService` |
| Analytics: summary, order metrics, time series, category sales, inventory | `AnalyticsController`, `AnalyticsService` |
| RFM segmentation, recommendations, forecast, demand, risk triage | `RfmService`, `RecommendationService`, `ForecastService`, `DemandService`, `RiskService` |
| Audit log of sensitive actions | `AuditService`, `AuditLog` |
| Brute-force login protection (429 + `Retry-After`) | `LoginRateLimiter` |
| Security headers (CSP, HSTS, nosniff, frame-deny, referrer, permissions) | `SecurityConfig` |
| Profile-based configuration safety | `application*.properties`, `ProductionConfigurationValidator`, `FlywayTestSafetyGuard` |

Admin UI routes: Products, Add Product, Orders, Create Order, Users, Coupons, Analytics, Insights, Profile.
Customer routes: Browse Products, My Orders, Place Order, Profile.

---

## 4. Resume-ready bullets

Use **four to six** of these, phrased in your own voice. They are deliberately written without invented numbers.

- Built a full-stack e-commerce admin and storefront application with a React 19 + Vite frontend and a Spring Boot 3.4 REST backend on Java 17, backed by MySQL and JPA.
- Designed a transactional checkout in Spring Boot that deducts stock under pessimistic row locks, recomputes totals server-side and rolls back atomically — preventing overselling and price tampering from the client.
- Implemented stateless JWT authentication with BCrypt password hashing, role-based URL and method-level authorization, JWT-derived ownership checks, login rate limiting and hardened HTTP security headers.
- Replaced whole-table list loading with server-side pagination, sorting and filtering across products, orders and users, and added a streamed CSV export that never buffers the full result set in memory.
- Eliminated N+1 query patterns in order analytics with fetch-join queries, and moved dashboard aggregation into database-side queries.
- Added four analytics/ML features — RFM customer segmentation, popularity-based recommendations, linear-regression sales forecasting with MAE/RMSE/MAPE evaluation, and demand/risk triage — each with documented methodology and explicit data-sufficiency guards.
- Isolated configuration by Spring profile so production fails fast without real secrets and never mutates schema, while local development and demos run against disposable or in-memory databases.
- Wrote and maintained automated tests across the stack: 229 backend tests on H2, 66 frontend component tests with Vitest and Testing Library, and a 7-test Playwright suite, all enforced by a GitHub Actions workflow that runs tests, lint and a production build.

**Do not add** user counts, revenue figures, latency numbers or "used by N people" unless you can measure and defend them.

---

## 5. Technical challenges and how they were solved

**1. Preventing overselling during concurrent checkout.**
Two customers buying the last unit is a classic race. Loading the product and then saving it allows a lost update. The fix: load the involved products with a pessimistic write lock (`findAllByIdInForUpdate`) inside a single `@Transactional` method, validate stock while holding the lock, deduct once, and let the transaction boundary guarantee atomicity. `TransactionalIntegrityConcurrencyTest` exercises concurrent checkout.

**2. Preventing price and discount tampering.**
The client sends quantities and a coupon code — never prices or totals. The server reloads products, recomputes subtotal from stored prices, validates the coupon's existence, active flag, expiry, usage limit and minimum order, then computes the discount itself.

**3. N+1 queries in the admin order list and analytics.**
Serializing each order's items triggered one query per order. A fetch-join query (`findAllWithItems`) loads orders and items together; `OrderListFetchJoinTest` and `OrderAnalyticsOptimizationTest` guard the behaviour, and dashboard aggregation moved into SQL instead of in-memory loops.

**4. Unbounded list endpoints.**
Early endpoints returned whole tables, which does not scale. Paged endpoints (`/paged`) with validated `page`/`size`/`sort` and server-computed totals were added and adopted by the UI, while legacy array endpoints were kept for compatibility — and documented as unsuitable for large datasets.

**5. Large CSV exports.**
Building one big string would risk memory pressure. The export streams rows through `StreamingResponseBody` with a `text/csv` content type and a dated filename, applying the same filters as the on-screen list.

**6. Secret and configuration safety.**
The base profile has no database defaults and never alters schema; a `ProductionConfigurationValidator` rejects blank, wildcard, HTTP or malformed production configuration at startup, and a Flyway safety guard prevents migrations from running against the wrong database during tests. This turns a class of deployment mistakes into a startup failure instead of silent damage.

**7. Keeping a working tree safe while hardening it.**
Every hardening step was validated by the existing suite, with no test weakened or skipped to obtain a green run.

---

## 6. Honest limitations (say these before you are asked)

1. **No first-admin bootstrap.** Registration always creates a `USER`; creating an admin requires an existing admin. A brand-new database therefore has no way in through the UI. Demos use the seeded `e2e` fixtures; the clean fix (guarded one-time seeding) is future work.
2. **Payments are mocked.** `PaymentService` simulates `PENDING → SUCCESS`; no real gateway, no PCI scope, no card data.
3. **Forecasting is simple linear regression.** No seasonality or ARIMA; the service returns `INSUFFICIENT_DATA` below five days of history rather than guessing.
4. **Recommendations are popularity/content based**, not collaborative filtering.
5. **Risk scoring is review triage**, not fraud detection — it flags orders for a human.
6. **Rate limiting is in-memory**, so limits are per instance and reset on restart; a multi-instance deployment needs a shared store.
7. **Legacy unbounded endpoints remain** for compatibility.
8. **No production deployment exists.** Phases 14 (database/staging readiness) and 17 (release re-audit) are documented as incomplete/blocked; the project makes no production-readiness claim.
9. **The E2E suite needs a local browser and JVM toolchain**; it is not part of the CI workflow (CI runs backend tests, frontend tests, lint and build).

---

## 7. "What was your contribution?" — how to answer without inventing

State the scope you personally owned, and separate it from inherited work. A defensible structure:

- "The repository went through a sequence of hardening phases — security, transactional integrity, pagination and performance, frontend testing, configuration isolation, release publishing. I owned [the phases / modules you actually worked on]."
- Then pick two items from §5 and explain the problem, your decision, and how you verified it. Depth on two beats a list of ten.
- If asked what you would do next, use §6: a bootstrap-admin mechanism, a real payment integration behind an interface, and a shared rate-limit store are honest, concrete answers.

---

## 8. Likely follow-up questions (short answers)

- **Why Spring Boot over plain servlets?** Auto-configuration, embedded server, mature security and data layers, and test slices — less plumbing, more business code.
- **Why JWT instead of sessions?** Stateless horizontal scaling and a clean separation between SPA and API; the trade-off is that revocation needs extra design (short expiry, rotation).
- **Why MySQL?** Relational integrity for orders/items/payments, transactions with row locking, and broad hosting support.
- **How do you know it works?** 229 backend tests on H2, 66 frontend tests, ESLint, a production build, plus prior Playwright runs against an isolated H2 backend — all reproducible locally, with CI running the suites on every push.
- **What would break first at scale?** Whole-table legacy endpoints, in-memory rate limiting, and analytic queries on large order tables; the paged endpoints and SQL-side aggregation are the first steps toward fixing that.
