# Deployment Runbook

Phase 23-E. Read the status line first: **nothing here has been deployed from
this repository, and no TLS certificate has been issued or verified.** This
document describes the intended procedure and the exact gaps that remain.

## 1. What exists

| Piece | File | Notes |
|---|---|---|
| Backend image | `springapp/Dockerfile` | multi-stage, runs as non-root `spring`, `SPRING_PROFILES_ACTIVE=prod`, health probe on `/actuator/health` |
| Frontend image | `reactapp/Dockerfile` | `npm ci` + `vite build`, served by `nginx:1.27-alpine`, health probe on `/healthz` |
| Plain HTTP stack | `docker-compose.yml` | local demo only (`docker` profile, `ddl-auto=update`) |
| TLS overlay | `docker-compose.tls.yml` | prepared configuration, never started |
| TLS nginx config | `deploy/nginx/ecom-tls.conf.template` | HTTP→HTTPS redirect, HSTS, same proxy rules |
| Schema migrations | `springapp/src/main/resources/db/migration/` | `V1` baseline, `V2` indexes, `V3` payment columns |

## 2. Production configuration

The `prod` profile refuses to start unless every value below is present
(`ProductionConfigurationValidator`): `DB_URL` (must be `jdbc:mysql:`),
`DB_USERNAME`, `DB_PASSWORD`, `JWT_SECRET` (≥ 32 bytes), `APP_CORS_ORIGINS`
(explicit `https://` origins, never `*`, never localhost).

Optional: `PAYMENT_PROVIDER` (default `mock`), `PAYMENT_WEBHOOK_SECRET`
(blank disables `/api/payments/webhook`), `BOOTSTRAP_ADMIN_ENABLED` /
`BOOTSTRAP_ADMIN_EMAIL` / `BOOTSTRAP_ADMIN_PASSWORD` for the one-time first
admin, `LOGIN_MAX_FAILED_ATTEMPTS`, `LOGIN_MAX_ATTEMPTS_PER_IP`.

Never bake these into an image or commit a `.env` file.

### 2.1 Schema migrations and the Flyway baseline (read before any deploy)

**V1, V2 and V3 have NOT been executed against the real database.** They are
written for MySQL 8 and reviewed, nothing more.

- `V1__baseline_schema.sql` **creates the entire schema** (tables, indexes,
  constraints). It is the starting point for a database, not a patch of one.
- **Fresh, empty database** — the normal path: apply `V1`, `V2`, `V3` in order
  with Flyway (`spring.flyway.enabled=true`, `locations=classpath:db/migration`).
- **Existing non-empty database without a `flyway_schema_history` table** —
  Flyway refuses to start (`baseline-on-migrate=false`), and that refusal is
  correct. Do **not** "fix" it by temporarily enabling migration on a populated
  schema: `V1` would fail part-way and leave a half-applied state.
  The only supported route is a deliberately reviewed baseline:

  1. Back up the database and prove the backup restores (section 6).
  2. Dump the existing schema **without data** (`mysqldump --no-data`) and
     diff it against `V1` + `V2` + `V3` by hand. Every table, column, index and
     constraint the migrations create must already exist and match.
  3. **Never baseline an unknown or mismatched schema.** If anything differs,
     stop and write a migration that closes the gap instead.
  4. Only then record the baseline (`flyway baseline -baselineVersion=3` or the
     equivalent) so Flyway treats the schema as "already at V3".
  5. Re-run `flyway info`/`validate` and confirm no pending migrations remain.

- **MySQL DDL is not fully transactional.** Each statement commits on its own,
  so a migration that fails midway leaves partial changes. `V2`/`V3` are written
  idempotently (guarded by `information_schema`) specifically so a rerun is
  safe, but any failed migration must be inspected by hand and may need
  `flyway repair` before retrying. Never rerun blindly.

**Enabling Flyway is a deliberate, temporary operation.** The `prod` profile
sets `spring.flyway.enabled=false` (`application-prod.properties`), so a
reviewed migration run must override it explicitly:

```bash
SPRING_FLYWAY_ENABLED=true   # one-off migration run only
```

The override belongs to the migration step — a dedicated job or a one-shot
container — never to the serving application. The serving process must start
with Flyway disabled: the schema was already migrated, and leaving Flyway
enabled would make the production schema a function of every restart while
also re-running `validate`/lock logic on each boot. Treat it as a temporary
operation, then confirm with `flyway info` that no migration is pending.

### 2.2 Trusted proxy for client IPs

The backend runs with `server.forward-headers-strategy=none`, so
`X-Forwarded-For` is ignored unless the direct peer matches
`security.proxy.trusted-proxies` (default loopback only; the compose profile
defaults to `172.16.0.0/12`). If you put a proxy in front, list its addresses —
otherwise every login shares one throttling bucket. Never widen it to `0.0.0.0/0`:
that would let any client choose its own rate-limit bucket.

## 3. Certificate provisioning

The repository ships no certificate and no ACME client. Two supported paths:

1. **Provided certificate** — obtain `fullchain.pem` and `privkey.pem` from your
   CA, put them in a directory outside the repository, and point
   `TLS_CERT_DIR` at it.
2. **ACME (e.g. certbot)** — issue on the host, then copy/link
   `/etc/letsencrypt/live/<domain>/fullchain.pem` and `privkey.pem` into
   `TLS_CERT_DIR`. Renewal must restart or reload the frontend container;
   nothing automates that yet.

Requirements: DNS for `TLS_DOMAIN` already points at the host; ports 80 and 443
are reachable; the certificate's name matches `TLS_DOMAIN` exactly.

## 4. First deployment (procedure, not yet executed)

```bash
# 1. Back up the database BEFORE any migration (see section 6).
# 2. Build and start without TLS first to validate configuration.
docker compose up -d --build

# 3. Verify health, then smoke-test the API.
curl -fsS http://127.0.0.1/healthz
curl -fsS http://127.0.0.1:8080/actuator/health   # or via the proxy: /api/... endpoints

# 4. Enable TLS.
export TLS_DOMAIN=ecom.example.com
export TLS_CERT_DIR=/srv/ecom/certs
docker compose -f docker-compose.yml -f docker-compose.tls.yml up -d
```

Verification after TLS (all still TODO for any real environment):
`openssl s_client -connect $TLS_DOMAIN:443 -servername $TLS_DOMAIN` shows the
expected chain; `curl -I http://$TLS_DOMAIN` returns `301`; the HSTS header is
present on the HTTPS response; the SPA loads and `/api/products` answers.

## 5. Rollback

The images are built locally, so a rollback means rebuilding a previous commit:

```bash
git log --oneline -5                 # identify the last known-good commit
git checkout <known-good-commit>     # or build from a tagged release
docker compose up -d --build
```

If a migration was already applied, rolling the code back does **not** roll the
schema back. Migrations here are additive only (indexes and nullable/defaulted
columns), so an older application version still runs against the newer schema.
This is the reason no destructive migration is allowed.

## 6. Backup and restore

```bash
# Logical backup (writes to the host, never into the repository)
docker compose exec -T db sh -c 'exec mysqldump -uroot -p"$MYSQL_ROOT_PASSWORD" \
  --single-transaction --routines --triggers "$MYSQL_DATABASE"' > /srv/backup/ecom-$(date +%F).sql

# Verify the dump is readable and non-empty
grep -c 'CREATE TABLE' /srv/backup/ecom-$(date +%F).sql

# Restore into an EMPTY database only
docker compose exec -T db sh -c 'exec mysql -uroot -p"$MYSQL_ROOT_PASSWORD" "$MYSQL_DATABASE"' \
  < /srv/backup/ecom-2026-01-01.sql
```

`--single-transaction` gives a consistent InnoDB snapshot without locking the
application out. Restoring over a live database is destructive; take a fresh
backup first and stop the backend. Backups must live outside the repository and
be encrypted at rest; no automated backup job is configured in this project.

## 7. Known gaps (do not treat as done)

- **TLS unverified.** No certificate was issued; the overlay has never been
  started.
- **Images are not digest-pinned.** `mysql:8.0`, `maven:3.9.4-eclipse-temurin-17`,
  `eclipse-temurin:17-jre`, `node:22-alpine` and `nginx:1.27-alpine` are mutable
  tags. Pinning requires real digests from the registry; inventing them would
  break the build, so this stays an explicit TODO.
- **No CI/CD deployment job.** `.github/workflows/quality.yml` builds and tests
  only.
- **No automated backups or certificate renewal.**
- **Rate limiting and token revocation are per-instance** (in-memory); a
  multi-replica deployment needs a shared store.
