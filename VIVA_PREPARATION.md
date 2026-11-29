# Viva Preparation — E-Commerce Admin Panel

Beginner-friendly questions with technically accurate answers, all grounded in this repository.
Where the project has a limitation, the answer says so — examiners reward that.

---

## A. Spring Boot

**A1. What is Spring Boot, and why use it here?**
Spring Boot is a convention-over-configuration layer on Spring. It provides an embedded web server, auto-configuration, starter dependencies and production features (health checks, externalized configuration). This project uses `spring-boot-starter-web`, `-security`, `-data-jpa`, `-validation` and `-actuator`, so the code focuses on controllers, services and repositories instead of XML wiring.

**A2. Walk me through a request.**
Browser → Axios with `Authorization: Bearer <JWT>` → `JwtAuthFilter` validates the token and populates the `SecurityContext` with `ROLE_ADMIN`/`ROLE_USER` → `SecurityConfig` URL rules and `@PreAuthorize` authorize → controller binds and validates the DTO → service applies business rules in a transaction → repository runs JPA/JPQL → JSON response. Errors funnel through `GlobalExceptionHandler`.

**A3. What is dependency injection, in one line?**
Objects receive their collaborators from the container instead of constructing them. Here, constructor injection (e.g. `OrderService` takes repositories) makes dependencies explicit and testable with mocks.

**A4. What do the annotations `@RestController`, `@Service`, `@Repository`, `@Transactional` do?**
`@RestController` = component + JSON response body binding. `@Service`/`@Repository` are stereotype components (the latter also translates persistence exceptions). `@Transactional` wraps the method in a database transaction: commit on success, rollback on runtime exception.

**A5. Why are there several `application*.properties` files?**
Profiles. `application.properties` is the safe base: no database defaults and `ddl-auto=validate`. `application-dev.properties` is opt-in local development with `update`. `application-prod.properties` requires real environment variables and refuses to start otherwise. `application-docker.properties` is an explicit demo profile. Tests and the demo use H2 through test resources. The base profile deliberately cannot silently connect to a database.

**A6. How does the app behave with no database configured?**
It fails fast: `spring.datasource.url=${DB_URL}` has no fallback, so startup aborts. That is intentional — better a loud failure than writing to the wrong database.

---

## B. React

**B1. Why React, and how is the app organized?**
React gives a component model with predictable state flow and a huge ecosystem. `App.jsx` defines two guarded dashboard routes; each dashboard owns nested routes; reusable pages live in `components/` and `UserComponents/`; `utils/api.js` centralizes HTTP.

**B2. What is a single-page application?**
One HTML document; navigation is handled client-side by React Router, so route changes do not reload the page. The server only serves the bundle and the API.

**B3. What are hooks? Give examples from this project.**
Functions that add state and lifecycle behaviour to components. `useState` holds form and UI state; `useEffect` loads data when a page mounts (`Analytics`, `Insights`); `useCallback` memoizes handlers such as CSV export; `useNavigate` performs programmatic redirects after login/logout.

**B4. How is the JWT stored and sent?**
On login the token, role, user id, name and email are written to `localStorage`. An Axios request interceptor adds `Authorization: Bearer <token>` to every call. A response interceptor clears the session and redirects to `/login` on 401.

**B5. Why can't a user just edit `localStorage` to become admin?**
They can change the label, and `PrivateRoute` might render the admin shell — but every protected API call is authorized on the server from the **signed** token. Editing localStorage produces a 401/403, not access. The UI guard is convenience; the JWT signature is the control.

**B6. What does `React.lazy` + `Suspense` do here?**
Code-splits the dashboards, so the login page does not download Recharts or the admin pages. The build output shows separate `AdminDashboard-*.js` and `UserDashboard-*.js` chunks.

**B7. How is styling done?**
Tailwind CSS utility classes; no separate CSS framework or component library.

---

## C. REST APIs

**C1. What makes this API RESTful?**
Resource-oriented URLs (`/api/products`, `/api/orders/{id}`), standard verbs (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`), JSON representations, and status codes that reflect outcome (200/201/400/401/403/404/429).

**C2. Difference between PUT and PATCH here?**
`PUT /api/products/{id}` replaces the product representation; `PATCH /api/orders/{id}/status` changes one field. `PATCH` expresses a partial, intention-specific update.

**C3. Which status codes matter in a demo?**
201 on order creation, 400 for validation or insufficient stock, 401 unauthenticated, 403 wrong role, 404 missing resource, 429 rate-limited login. All are produced by the app, not by the client.

**C4. How are errors shaped?**
`GlobalExceptionHandler` converts validation and business exceptions into JSON messages without leaking stack traces. Security failures are JSON too: `{"message":"Authentication required"}` for 401 and `{"message":"Access denied: insufficient permissions"}` for 403.

**C5. Why DTOs instead of exposing entities?**
To control the contract, apply Bean Validation at the boundary, and prevent accidental leakage — notably `User.password`, which is `@JsonProperty(WRITE_ONLY)` as a second line of defence.

**C6. How is the API versioned?**
It is not versioned; endpoints are stable within this project, and paged variants were added alongside legacy array endpoints rather than breaking them.

---

## D. MySQL and schema design

**D1. Which tables exist?**
`users`, `products`, `orders`, `order_items`, `coupons`, `payments`, `audit_logs` — seven entities, matching `V1__baseline_schema.sql` (InnoDB, `utf8mb4`).

**D2. Explain the relationships.**
One user has many orders; one order has many items; each item references one product; an order may reference a coupon by code; an order may have payments; audit logs are standalone. `order_items` is the join table carrying `quantity` and `price_at_purchase`.

**D3. Why store `price_at_purchase` on the item?**
So historical orders keep their original price when a product's price later changes. Storing only the current price would silently rewrite history.

**D4. Why is `Order.userId` nullable?**
Rows created before the column existed must remain valid; ownership checks treat a null owner as not-owned by a customer.

**D5. What is a foreign key and why use it?**
A constraint that a child row references an existing parent. It protects referential integrity — no order item pointing at a deleted product.

**D6. What is normalization here?**
Products, orders, order items, users, coupons and payments are separate tables with keys rather than duplicated columns. The deliberate exception is the coupon **code** on the order, a soft reference that preserves what was applied.

**D7. How is schema managed in production?**
Flyway's `V1__baseline_schema.sql` defines the baseline, and production runs `ddl-auto=validate` with Flyway disabled at runtime in the documented setup. A separate `flyway-test` profile exists for isolated migration testing. Hibernate never auto-alters a production schema.

**D8. Why does the demo use H2?**
It is in-memory, needs no server, and cannot touch a real database. The `e2e` profile sets `MODE=MySQL` so MySQL-flavoured SQL still behaves predictably.

---

## E. JWT, BCrypt and RBAC

**E1. What is a JWT?**
A signed, self-contained token: header, payload (claims such as `sub` = email, `role`, `userId`, expiry) and signature. The server verifies the signature and trusts the claims without a session lookup. Here it is HS256 with a configurable secret and expiration (`jwt.expirationMs`).

**E2. Why HS256 rather than RS256?**
A single backend both signs and verifies, so a shared secret is sufficient and simpler. RS256 becomes preferable when multiple services must verify tokens without holding the signing key.

**E3. Why BCrypt for passwords?**
It is a deliberately slow, salted hash designed for passwords. Even a database leak does not reveal plaintext, and identical passwords produce different hashes. The encoder is `BCryptPasswordEncoder`; the hash is never serialized.

**E4. How does role-based access control work?**
Two layers: URL rules in `SecurityConfig` (e.g. `/api/users/**` requires `ADMIN`) and method-level `@PreAuthorize` (e.g. admin registration). The filter maps the token's role to `ROLE_ADMIN`/`ROLE_USER` authorities.

**E5. How is ownership enforced for orders and payments?**
The service reads the caller's `userId` from the authenticated principal and filters or checks against the stored owner. A client-supplied id is never trusted for ownership. That is why `/api/orders/my` exists separately from the admin `/api/orders`.

**E6. What if a token is stolen?**
It is valid until expiry (one hour by default). Mitigations present: short expiry, HTTPS in production, no token in URLs, tokens never logged. Missing: refresh-token rotation and a revocation list — an honest limitation of a stateless design.

**E7. What is the login rate limiter?**
An in-memory counter per normalized email and per client IP. After N failures inside a window, callers get 429 with `Retry-After`. The check runs **before** password verification, so blocked callers cannot burn BCrypt time, and the response is identical for existing and non-existing accounts to avoid user enumeration.

**E8. What is the password policy?**
At least 8 printable ASCII characters with lowercase, uppercase, a digit and a special character — enforced on the server and mirrored in the registration form.

**E9. Can a deactivated account still log in?**
No. The active flag is checked after password verification (so account status is not leaked to someone who cannot prove the credentials), and an inactive user never receives a JWT.

---

## F. Transactions and pessimistic locking

**F1. What is a transaction?**
A unit of work that either fully commits or fully rolls back (ACID). Checkout touches stock, coupon usage and order rows; a partial commit would corrupt inventory.

**F2. What does `@Transactional` do in `OrderService`?**
Wraps create/cancel/delete in one database transaction: any exception rolls everything back. Stock deduction and order persistence therefore succeed or fail together.

**F3. What is the overselling problem?**
Two concurrent checkouts read stock = 1, both pass the check, both write 0, and two orders exist for one unit. This is a lost update / race condition.

**F4. How does pessimistic locking solve it?**
`findAllByIdInForUpdate` issues `SELECT … FOR UPDATE`, so the second transaction blocks until the first commits, then re-reads the already-decremented stock and fails with "Insufficient stock". Optimistic locking (`@Version` + retry) is the alternative, better under low contention and worse under retries.

**F5. What are the trade-offs of pessimistic locking?**
It holds row locks for the transaction duration: safe and simple, but it can serialise hot products and risks lock waits/timeouts. Lock ordering matters too — locking products in a stable order avoids deadlocks.

**F6. What happens when an order is cancelled?**
Status changes to `CANCELLED` and stock is restored for each item, in the same transaction. Only `PENDING`/`PROCESSING` orders may be cancelled. Admin deletion restores stock unless the order was already cancelled or delivered — otherwise units would be returned twice.

**F7. How is coupon usage kept consistent?**
Coupon validation and consumption happen inside the same transaction as order creation, so a coupon cannot be counted twice for one order or consumed by an order that rolls back.

---

## G. The N+1 query problem

**G1. What is N+1?**
One query loads N parent rows, then one extra query per parent loads its children: 1 + N round trips. An admin order list with 100 orders becomes 101 queries.

**G2. How was it fixed?**
A fetch join (`findAllWithItems`) loads orders and their items in one query, and analytics aggregation runs in the database rather than looping over lazily-loaded collections. `OrderListFetchJoinTest` and `OrderAnalyticsOptimizationTest` protect this.

**G3. Why not just use `EAGER`?**
Eager fetching everywhere causes cartesian products and unintended heavy loads. Explicit fetch joins keep the decision local to the query that needs the data.

---

## H. Pagination and CSV export

**H1. Why paginate?**
Returning whole tables wastes memory, bandwidth and database time. `/api/products/paged`, `/api/orders/paged`, `/api/orders/my/paged` and `/api/users/paged` return a page plus server-computed totals, with validated `page`/`size`/`sort` and filters.

**H2. Why must totals come from the server?**
If the browser counted only the current page, "1,240 products" would become "12". `PageResponse` carries `totalElements`/`totalPages` computed by the database.

**H3. What is Spring Data's `Pageable`?**
An abstraction for page number, size and sort that JPA translates into `LIMIT`/`OFFSET` and `ORDER BY`.

**H4. Why are sort fields validated?**
An unvalidated `sort` parameter can reference non-existent properties (error) or be abused. `PageRequestParams` restricts page, size and sort to acceptable values.

**H5. How does the CSV export work?**
`GET /api/orders/export` returns `text/csv` through `StreamingResponseBody`; `writeOrdersCsv` writes rows as they are read, applying the same filters as the list, with a dated filename. Streaming avoids holding the entire export in memory.

**H6. What are the risks of CSV export?**
Formula injection (cells beginning with `=`, `+`, `-`, `@`) and unbounded exports on very large tables. Mitigations here are server-side filtering and streaming; a hardened export would also escape formula prefixes and cap row counts.

---

## I. Testing and CI/CD

**I1. What test levels exist?**
Unit/service tests, `@WebMvcTest`-style controller tests, and `@SpringBootTest` integration tests on H2 (security matrix, checkout authorization, payment visibility, pagination, CSV, concurrency, configuration guards) — **229 tests in 35 classes**. Frontend: **66 tests in 16 files** with Vitest + Testing Library. End-to-end: **7 Playwright tests in 2 specs** against a real backend on the `e2e` profile with H2.

**I2. Why H2 instead of MySQL for tests?**
Speed, isolation and no external service: tests cannot corrupt a real database. The trade-off is dialect differences, which is why a separate isolated Flyway test profile exists to exercise MySQL-specific migration behaviour.

**I3. What does the security test suite prove?**
That anonymous callers get 401/403 on protected routes, that `USER` cannot reach admin endpoints, that ownership is enforced, that a token signed with the wrong key is rejected, that headers/CORS behave, and that inactive users cannot log in.

**I4. What is the concurrency test doing?**
`TransactionalIntegrityConcurrencyTest` runs concurrent checkouts against limited stock and asserts the invariant: stock never goes negative and successful orders match available units.

**I5. What does CI run?**
`.github/workflows/quality.yml` on every push and pull request: frontend `npm ci` → `npm run test:run` → `npm run lint` → `npm run build` on Node 22, and backend `./mvnw --batch-mode test` on Temurin Java 17. No deployment, no database, no migration. Permissions are read-only and superseded runs are cancelled.

**I6. Is this CD?**
No — it is CI only. Delivery is manual; the project documents no automated deployment, and Phase 14/17 record that staging and release readiness remain incomplete.

**I7. What would you add to the test strategy?**
Contract tests for the API surface, mutation or coverage thresholds, accessibility checks on key forms, and Playwright in CI with a pinned browser image.

---

## J. Docker

**J1. What problem does Docker solve here?**
Reproducible environments: the frontend image builds the SPA and serves it through nginx, which also proxies `/api` and `/auth`; the backend image runs the Spring Boot jar; MySQL runs in its own container with a named volume.

**J2. Why is MySQL not published to the host?**
Only the compose network needs it. Not publishing the port removes an attack surface and prevents conflicts with a host MySQL on 3306.

**J3. How does startup ordering work?**
Health checks: MySQL reports healthy via `mysqladmin ping`, the backend exposes `/actuator/health`, and `depends_on: condition: service_healthy` gates each stage. The frontend only starts once the backend is healthy.

**J4. Why is the `docker` profile a demo profile?**
It runs `ddl-auto=update` so an empty volume works immediately. Production uses `prod`, which validates schema, disables Flyway at runtime and rejects weak configuration. Mixing the two would either break first-run demos or risk schema mutation in production.

**J5. How are secrets handled?**
Via environment variables, required by compose (`:?` fails if unset), supplied from a git-ignored `.env`. No credentials are baked into images.

**J6. Is the frontend build environment-safe?**
`VITE_API_BASE_URL` is empty for the Docker build, so the SPA makes same-origin requests through nginx. Only public values may use the `VITE_` prefix, since they are compiled into the bundle.

**J7. What is not containerized or automated?**
No orchestration, no TLS termination, no staging environment, no automated deployment pipeline. Phase 14 (verified backup/restore and staging database) remains incomplete.

---

## K. ML insights and their limits

**K1. What does RFM mean?**
Recency, Frequency, Monetary value. Customers are grouped by `userId` (or lower-cased email), each metric is percentile-scored 1–5 within the actual population, and deterministic segments follow (High Value, Loyal, New, Potential Loyal, At Risk, Inactive, Regular).

**K2. Why percentile scoring instead of fixed thresholds?**
Fixed rupee or count thresholds do not transfer between datasets. Percentiles rank customers against their own population, so the output stays meaningful as volume changes.

**K3. How do recommendations work?**
Popularity = units sold per product (non-cancelled). If the user has history, recommend in-stock products from the same categories they have not bought; otherwise fall back to globally popular in-stock items. Score is `0.7 × popularity + 0.3 × stock`, with a documented fallback. Each item carries a human-readable reason.

**K4. How does forecasting work?**
Build a daily revenue series (default 60 days), split 80/20, fit ordinary least squares (`y = intercept + slope·x`), report MAE/RMSE/MAPE on the held-out window, refit on all data, then project N days. Fewer than five days of history returns `INSUFFICIENT_DATA` instead of a fabricated number.

**K5. What are the model's weaknesses?**
No seasonality, no promotion or holiday effects, sensitive to outliers, and linear extrapolation beyond the observed range. It is a baseline, not a production forecaster.

**K6. What is demand prediction?**
`avgDailyDemand = unitsSold / salesSpanDays`; predicted demand over a 14-day lead time; reorder threshold at 21 days. Products are labelled Critical / Reorder Recommended / Low Stock / Healthy, with a threshold of 10 for products without history.

**K7. What is risk triage?**
Per-order signals relative to that customer's own history: value above 3× their average, a line quantity of 10 or more, three or more orders in 24 hours, abnormal cancellations. Each flag carries a reason. It is a review aid, **not** a fraud verdict.

**K8. How do you avoid claiming more than you built?**
By naming the method precisely (linear regression, popularity ranking, percentile RFM) and stating the data-sufficiency guard. "ML-powered" without those qualifiers would be misleading.

---

## L. Mock payments and security limitations

**L1. How are payments implemented?**
`POST /api/payments` with an `orderId` and method `MOCK`. The server derives the amount from the stored order — the client cannot send a price — creates a `Payment` with a transaction reference, moves it `PENDING → SUCCESS`, and can render an invoice (number, line items, subtotal, discount, total) as JSON.

**L2. What would a real integration require?**
A provider SDK behind an interface, idempotency keys, webhook signature verification, server-side amount reconciliation, retry/refund handling, PCI-scope avoidance via hosted fields, and an audit trail. None of that exists here, and the code does not pretend otherwise.

**L3. Which security limitations should you state openly?**
No refresh-token rotation or revocation list; in-memory rate limiting (per instance, reset on restart); no MFA; no email verification or password reset; CSRF disabled because the API is stateless and token-based (correct for this design, but it means cookies must never carry the session); no per-endpoint audit of reads; legacy unbounded endpoints; the dev JWT fallback secret must be overridden in production; and multi-instance deployments need a shared limiter and sticky considerations.

**L4. What is done well that you can defend?**
BCrypt hashing with write-only passwords; signed HS256 tokens with expiry and no secrets in logs; two-layer authorization plus JWT-derived ownership; fail-fast production configuration validation; hardened headers (CSP `default-src 'none'`, HSTS, nosniff, frame-deny, referrer and permissions policies); exact-origin CORS; Bean Validation plus a centralized handler that leaks no stack traces; parameterised Spring Data queries (no string-concatenated SQL); audit logging of sensitive actions that never breaks a business operation.

**L5. Why is CSRF disabled, and is that safe?**
CSRF exploits ambient cookie credentials. This API authenticates with an `Authorization` header and keeps no session cookie, so a cross-site form cannot forge an authenticated request. If cookie-based auth were ever added, CSRF protection would have to return.

---

## M. Cross-cutting questions examiners like

**M1. Biggest technical risk in the project?**
The lack of a bootstrap-admin path (a fresh database has no admin) and the absence of a verified staging environment. Both are documented rather than papered over.

**M2. What are you most proud of?**
Pick one and go deep — the transactional checkout with pessimistic locking is the strongest answer, because the failure mode (overselling) is easy to explain and the fix is verifiable by a concurrency test.

**M3. What would you do with two more weeks?**
A guarded one-time admin bootstrap, refresh tokens with rotation, Playwright in CI, a real payment provider behind an interface, and a staging environment with a verified backup/restore procedure.

**M4. How do you know the app is correct?**
Freshly re-run evidence: 229 backend tests, 66 frontend tests, ESLint clean, production build green — plus CI on the release commit. And when something is not verified, say so: the Playwright suite was configured and previously passed but was not re-executed in the latest phase.
