# UniSystems POS API

Spring Boot API foundation for the first MVP increment. It adds PostgreSQL-backed tenant, branch, staff, membership, and product records; password sign-in; short-lived signed bearer tokens; role checks; and tenant-scoped product search/creation.

This is **not yet a live POS backend**. Sales, tenders, inventory ledger transactions, refunds, register shifts, full staff administration, and the React API integration remain to be implemented. Do not use it for production transactions or onboard another retailer until those controls and the operational release gates are complete.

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

## API foundation

- `GET /actuator/health` — public health status.
- `POST /api/v1/auth/login` — accepts `email`, `password`, and `tenantSlug`; returns a short-lived access token only if the active user belongs to that tenant.
- `GET /api/v1/auth/me` — authenticated identity, tenant, and role.
- `GET /api/v1/products?query=...` — authenticated, active products scoped to the tenant in the signed token.
- `POST /api/v1/products` — `ADMIN` or `MANAGER`; tenant ID is taken from the token, never the request body.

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

The initial schema is versioned in `src/main/resources/db/migration/`. Hibernate validates the schema; it does not create or alter production tables. Tenant IDs are derived from the verified JWT, and catalog queries include that tenant ID in their database predicate.
