# UniSystems POS API

Spring Boot API for the local UniSystems retail MVP implementation. In addition to tenant, branch, staff, membership, and product records, it provides authenticated branch/register workflows, shifts, cash checkout, returns, stock movements, delivery receiving, staff administration, and sales reporting. PostgreSQL migrations are the schema source of truth.

The API and React live workspace are local implementation work and are **not ready for production transactions or a live pilot**. Tax, external payment processing/refunds, approved return policy, PostgreSQL migration verification, staging, backup/restore, monitoring, and operating procedures remain incomplete. The legacy frontend preview is in-memory and is separate from the API-backed workspace.

## Local development

Requirements: Java 21 or newer, Docker Compose, and internet access for the first Maven Wrapper run.

From `backend/`, start PostgreSQL:

```powershell
docker compose up -d database
```

Set a unique local signing key and the initial tenant administrator. Do not commit these values or reuse them in production:

```powershell
$bytes = New-Object byte[] 48
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$rng.GetBytes($bytes)
$env:UNISYSTEMS_JWT_SECRET = [Convert]::ToBase64String($bytes)
$rng.Dispose()

$env:UNISYSTEMS_BOOTSTRAP_TENANT_NAME = "Ubuntu Jwa Batho"
$env:UNISYSTEMS_BOOTSTRAP_TENANT_SLUG = "ubuntu-jwa-batho"
$env:UNISYSTEMS_BOOTSTRAP_BRANCH_NAME = "Main store"
$env:UNISYSTEMS_BOOTSTRAP_BRANCH_TIMEZONE = "Africa/Johannesburg"
$env:UNISYSTEMS_BOOTSTRAP_BRANCH_CURRENCY = "ZAR"
$env:UNISYSTEMS_BOOTSTRAP_ADMIN_NAME = "Store administrator"
$env:UNISYSTEMS_BOOTSTRAP_ADMIN_EMAIL = "admin@example.test"
$env:UNISYSTEMS_BOOTSTRAP_ADMIN_PASSWORD = "replace-with-a-unique-password"
```

Run the API:

```powershell
.\mvnw.cmd spring-boot:run
```

The initial tenant/bootstrap settings are only used when the database contains no tenant. Set branch timezone and currency to values confirmed for that business. The bootstrap password must be at least 12 characters and is BCrypt-hashed before storage; the plaintext is not logged or persisted. Existing tenant data is never overwritten by the bootstrap process.

To run tests:

```powershell
.\mvnw.cmd test
```

## API capabilities

- `GET /actuator/health` — public health status.
- `POST /api/v1/auth/login` — accepts `email`, `password`, and `tenantSlug`; returns a short-lived access token only if the active user belongs to that tenant.
- `GET /api/v1/auth/me` — authenticated identity, tenant, and role.
- `GET /api/v1/products?query=...` — authenticated, active products scoped to the tenant in the signed token.
- `POST /api/v1/products` — `ADMIN` or `MANAGER`; tenant ID is taken from the token, never the request body.
- Retail APIs cover branch/register selection, shift open/close, cash sales, returns, stock and movements, delivery receiving, staff, and sales reports. Mutating sale, return, delivery, and stock movement requests require an `Idempotency-Key`.

Example login body:

```json
{
  "email": "admin@example.test",
  "password": "replace-with-a-unique-password",
  "tenantSlug": "ubuntu-jwa-batho"
}
```

Pass the returned token as `Authorization: Bearer <accessToken>`. API responses do not disclose password hashes. Product prices are integer minor units (for example, cents), and the API does not calculate tax.

## Required configuration

`UNISYSTEMS_JWT_SECRET` is required and must be at least 32 bytes. Configure `DATABASE_URL`, `DATABASE_USERNAME`, and `DATABASE_PASSWORD` for the target database. `UNISYSTEMS_FRONTEND_ORIGIN` controls the single allowed browser origin. Set these through the deployment platform's secret/configuration manager in hosted environments.

The schema is versioned in `src/main/resources/db/migration/`. Hibernate validates the schema; it does not create or alter production tables. Tenant IDs are derived from authenticated server-side identity, and tenant/branch-scoped operations validate access. Current tests use H2 and supplemental tables; they do not prove that the PostgreSQL migrations or PostgreSQL-specific behavior work. Run the migrations and `ddl-auto=validate` against PostgreSQL before considering a pilot.

Before a hosted pilot, add and verify login throttling, a forced first-login password change for administrator-created staff, and an independently reconciled cash-refund workflow. These remain known security/operations gaps; the current API should not be exposed as a production service.
