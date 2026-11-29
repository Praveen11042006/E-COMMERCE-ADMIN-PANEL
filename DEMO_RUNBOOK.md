# College Demo Runbook — E-Commerce Admin Panel

Practical, copy-paste instructions for demonstrating this project on Windows.
Every command and account below is derived from files in this repository.

> **Read the two safety rules first.**
> 1. **Never point this demo at the MySQL server already listening on port 3306.** Its contents are unknown and it may hold real project data.
> 2. **Never start, stop, reuse or modify the Phase 14 staging container** `ecom14-staging-mysql` (published on `127.0.0.1:3310`). The recommended demo path does not need it, does not use Docker at all, and stores everything in memory.

---

## 1. Prerequisites

| Requirement | Why | Verified locally |
|---|---|---|
| Windows 10/11 with PowerShell 5.1+ | Run the two terminals | Yes |
| JDK 17 or newer | Backend (`pom.xml` sets `java.version=17`) | JDK 23.0.1 |
| Apache Maven 3.9+ on `PATH` | `reactapp/e2e/start-backend.mjs` calls `mvn`; also used for the fallback | 3.9.11 |
| Node.js 20.19+ / 22.12+ | Vite 7 requirement | v24.22.2 |
| npm 10+ | Scripts | 10.9.0 |
| Internet (first run only) | Maven may resolve cached dependencies the first time | Cached here |

Dependencies are **already installed** (`reactapp/node_modules` exists), so no install step is needed. If they are ever missing, use `npm ci` in `reactapp` — **not** `npm install`, so `package-lock.json` stays byte-identical.

No MySQL, no Docker, no `.env` file, and no database credentials are required for the recommended path.

---

## 2. What the recommended path actually runs

`reactapp/e2e/start-backend.mjs`:

1. runs `mvn -q -DskipTests test-compile dependency:build-classpath -Dmdep.outputFile=target/e2e-classpath.txt -Dmdep.includeScope=test`;
2. builds a classpath of `target/classes`, `target/test-classes` and the test-scope dependencies;
3. launches `com.examly.springapp.ECommerceAdminPanelApplication` with `-Dspring.profiles.active=e2e --server.port=8080`.

The `e2e` profile loads `springapp/src/test/resources/application-e2e.properties`:

- datasource `jdbc:h2:mem:e2e;DB_CLOSE_DELAY=-1;MODE=MySQL`, user `sa`, empty password;
- `ddl-auto=create` — schema is created from the JPA entities;
- Flyway disabled;
- CORS allows `http://localhost:5173` and `http://127.0.0.1:5173`;
- a fixed test-only JWT key and relaxed login-failure limits.

`E2ESeedData` (profile `e2e`) then inserts:

- 14 products named `E2E Product 01` … `E2E Product 14`, prices 10.00–140.00, category `E2E Category`, stock 100 each;
- 1 `DELIVERED`, **unpaid** order for the seeded customer, dated one day ago.

Because H2 is in-memory, **restarting the backend resets all data** to this seed. That is the reset button.

---

## 3. Startup (recommended: isolated H2, no MySQL, no Docker)

Every command in this section runs from the **repository root** — the folder that
contains `docker-compose.yml`, `springapp/` and `reactapp/`. Clone or unzip the project
anywhere, open PowerShell in that folder, and use the relative paths below.

### 3.1 Terminal 1 — backend

```powershell
node reactapp\e2e\start-backend.mjs
```

Wait for the Spring Boot banner and a line containing `Tomcat started on port 8080`. A first run also compiles, so allow up to ~2 minutes.

Verify from a second PowerShell window:

```powershell
Invoke-RestMethod http://localhost:8080/actuator/health
```

Expected: `status` = `UP`. This endpoint is unauthenticated by design (`SecurityConfig`).

### 3.2 Terminal 2 — frontend

```powershell
cd .\reactapp
npm run dev
```

Open <http://localhost:5173>. The base URL comes from `reactapp/.env.development` (`VITE_API_BASE_URL=http://localhost:8080`), which matches `api.js`.

### 3.3 Fallback if `mvn` is not on `PATH`

Use the committed wrapper instead of the Node launcher:

```powershell
cd .\springapp
.\mvnw.cmd -q -DskipTests test-compile "dependency:build-classpath" "-Dmdep.outputFile=target/e2e-classpath.txt" "-Dmdep.includeScope=test"

$deps = (Get-Content target\e2e-classpath.txt -Raw).Trim()
java -cp "target\classes;target\test-classes;$deps" `
  -Dspring.profiles.active=e2e `
  com.examly.springapp.ECommerceAdminPanelApplication `
  --server.port=8080
```

On Windows the classpath separator is `;`.

---

## 4. Demo accounts (test fixtures only)

These credentials are **declared in the repository** — `E2ESeedData.ADMIN_EMAIL` / `ADMIN_PASSWORD` and the mirrored constants in `reactapp/e2e/helpers.js`:

| Role | Email | Password |
|---|---|---|
| ADMIN | `admin@e2e.test` | `Admin@12345` |
| USER (customer) | `customer@e2e.test` | `Customer@12345` |

They exist **only** in the in-memory `e2e` database. They are test fixtures, not real users, and they are deleted when the backend stops.

> **Do not assume a fresh database has an admin.** In the normal application profiles there is no seeded admin and no bootstrap endpoint: `POST /auth/register` always creates a `USER`, and `POST /auth/register/admin` requires an existing admin token. If you demo on a fresh MySQL database, the admin panel is unreachable until an account is promoted manually (see §9).

---

## 5. Ten-minute demonstration sequence

Timings are a guide; adjust to the examiner's interest. The seeded data is small, so keep the story focused on behaviour rather than volume.

| Time | Step | What to say / show |
|---|---|---|
| 0:00 | Slide or verbal intro | "Full-stack e-commerce admin + customer app: React 19 SPA, Spring Boot REST API, MySQL in production, H2 for demos and tests." |
| 0:40 | Log in as **admin@e2e.test** | Show JWT issued, role-based redirect to `/admin`, and the 8-item admin nav. |
| 1:10 | **Products** | Search, filter by category, change sort, page through the catalogue; note the list is server-paginated (`/api/products/paged`) and the KPI header uses `/api/products/stats`. |
| 2:10 | **Add Product** | Submit an invalid price/stock first to show Bean Validation errors returned as JSON; then create a valid product and show it appear. |
| 3:00 | **Orders** | Open an order, change status (`PATCH /api/orders/{id}/status`), show filters and pagination, then click **Export CSV** — the file is streamed from `/api/orders/export`. |
| 4:00 | **Users** | Paginated user list, open a user, show role display. (Avoid deactivating `customer@e2e.test` mid-demo; if you do, reactivate it.) |
| 4:40 | **Coupons** | Create a percentage coupon (e.g. code `DEMO10`, 10 %, minimum order, expiry). Mention validation happens server-side, never in the browser. |
| 5:30 | **Analytics** | KPI cards, revenue/order trend charts, category sales and inventory — all aggregated in SQL, not in the browser. |
| 6:30 | **Insights** | RFM segments, demand prediction, risk triage, forecast. **Say honestly:** with one seeded order the forecast returns `INSUFFICIENT_DATA` (needs ≥ 5 days); that guard is intentional. |
| 7:30 | Log out, log in as **customer@e2e.test** | Show the customer nav and that `/admin/*` is blocked by `PrivateRoute` + backend 403. |
| 8:00 | **Place Order** | Add `E2E Product 01`, apply `DEMO10`, place the order, then pay with the mock gateway and open the invoice. |
| 9:00 | **My Orders** | Show the new order, cancel one, and explain that stock is restored inside the same transaction. |
| 9:40 | Close | Mention: 229 backend tests, 66 frontend tests, ESLint clean, production build green, GitHub Actions on the release commit — and one honest limitation (mock payments, no first-admin bootstrap). |

**Do not** demonstrate the login brute-force limiter during the graded demo unless asked; the `e2e` profile raises the thresholds and a 429 mid-demo looks like a failure. Mention it verbally, or show it afterwards against a throwaway backend.

---

## 6. Optional alternative: Docker Compose (needs your own approval)

Only if the examiner asks for the container path. It requires a `.env` file and creates a Docker volume; it does **not** use the Phase 14 staging container.

```powershell
# run from the repository root
Copy-Item .env.example .env
# edit .env: strong DB_PASSWORD, MYSQL_ROOT_PASSWORD and a JWT_SECRET of 32+ characters
docker compose up --build
```

Frontend: <http://localhost:3000>. Backend is reachable only through nginx; MySQL stays on the private network and is **not** published to the host.

Tear down with `docker compose down` (add `-v` only if you also want to drop the demo volume).

Caveats to state out loud:

- the `docker` Spring profile runs `ddl-auto=update` and is a **demo profile only**;
- a fresh volume has **no admin account** (B1) — use §9 before relying on it;
- `.env` must never be committed.

---

## 7. Optional alternative: local MySQL with the `dev` profile

Only with a **disposable** database you created yourself.

```powershell
$env:SPRING_PROFILES_ACTIVE = 'dev'
$env:DB_URL = 'jdbc:mysql://localhost:3306/ecom_demo_disposable'
$env:DB_USERNAME = '<your-local-user>'
$env:DB_PASSWORD = '<your-local-password>'
cd .\springapp
.\mvnw.cmd spring-boot:run
```

**Hard rules:** the database name must not be `ecom`; `dev` runs `ddl-auto=update` and will alter whatever it connects to; never reuse credentials from another environment or secret store; never leave these variables set in a shell you later use for other work.

---

## 8. Troubleshooting and recovery

| Symptom | Cause | Fix |
|---|---|---|
| `Port 8080 already in use` | Another backend running | `Get-NetTCPConnection -LocalPort 8080 -State Listen` → stop **only** that PID, then retry |
| Vite starts on 5174 instead of 5173 | 5173 occupied | Close whatever holds 5173; the `e2e` profile only allows CORS from 5173. Do not change config for a demo |
| Page loads but every call fails / instant redirect to `/login` | Backend not running | Check terminal 1 and `Invoke-RestMethod http://localhost:8080/actuator/health` |
| Login returns 401 | Wrong credentials or backend on a non-`e2e` profile (no seeded users) | Use `admin@e2e.test` / `Admin@12345` **and** confirm the `e2e` profile is active |
| Login returns 429 | Rate limiter tripped | The `e2e` profile locks out for 1 second; wait, or restart the backend |
| Admin login lands on `/user` | That account is `USER` | Use the seeded admin account |
| Admin panel 403 on `/api/users` | Logged in as customer | Log out, log in as admin |
| `Insights` forecast says insufficient data | Fewer than 5 days of orders | Expected; explain the guard |
| `mvn: command not found` | Maven not on `PATH` | Use the §3.3 wrapper fallback |
| `mvnw.cmd` permission/unzip error | Corrupt wrapper cache | `.\mvnw.cmd -v` once; if it still fails, use system `mvn` |
| Seed data disappeared | Backend restarted (H2 is in-memory) | Restart is the reset; the seed is recreated automatically |
| Port 3000 free but nothing there | Docker path not started | Use §3 (5173) or start compose in §6 |

**Full recovery (fastest path back to a known-good state):**

1. `Ctrl+C` in both terminals (backend, then frontend).
2. Confirm ports are free: `Get-NetTCPConnection -LocalPort 8080,5173 -State Listen` returns nothing.
3. Restart §3.1, wait for `UP`, restart §3.2.
4. Log in with the seeded admin account.

**Nothing in this runbook writes to the repository.** The only files touched are ignored build outputs (`springapp/target`, `reactapp/dist`, `reactapp/node_modules/.vite`).

---

## 9. If you must use a real MySQL database (B1 workaround)

There is no in-app way to create the first admin. On a **disposable** database only:

1. register a normal account through the UI (`/register`, role `USER`);
2. promote it directly in the database, e.g.
   `UPDATE users SET role = 'ADMIN' WHERE email = '<the account>';`
3. log out and log back in so a fresh JWT carries the new role.

State this openly in the viva: it is a genuine gap in the project (no bootstrap-admin mechanism), and the clean fix — a one-time seeding step guarded by an environment flag — is future work, not something already implemented.

---

## 10. Two-minute pre-demo checklist

- [ ] Terminals closed from previous runs; ports 8080 and 5173 free.
- [ ] Backend started with the `e2e` profile; `/actuator/health` returns `UP`.
- [ ] Frontend on exactly port 5173.
- [ ] `admin@e2e.test` logs in and shows the 8-item admin nav.
- [ ] `customer@e2e.test` logs in and cannot reach `/admin/*`.
- [ ] One product, one coupon, one order created during the rehearsal (then restart the backend to reset).
- [ ] CSV export downloads.
- [ ] Known limitations sentence ready: mock payments, no first-admin bootstrap, in-memory demo data.
