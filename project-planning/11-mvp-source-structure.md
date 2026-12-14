# Proposed MVP Source-Code Structure

**Status:** Proposed implementation layout; align with the repository when scaffolding begins  
**Version:** 0.1  
**Stack:** React + TypeScript frontend; Java + Spring Boot backend; PostgreSQL database

## 1. Structure principles

- Separate frontend and backend so each can be built and tested independently.
- Organize code by business capability, not by one large catch-all file.
- Keep sale, inventory, and permission rules on the backend; the browser is not the source of truth.
- Keep API transport objects separate from database entities and domain rules.
- Use migrations as the versioned source of database schema changes.
- Add modules only when MVP requirements need them; this is a starter structure, not a demand to build every folder immediately.

## 2. Proposed repository layout

```text
ubuntu-unity-pos/
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── app/
│   │   ├── components/
│   │   ├── features/
│   │   ├── services/
│   │   ├── hooks/
│   │   ├── routes/
│   │   ├── types/
│   │   ├── utils/
│   │   ├── styles/
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── tests/
│   └── package.json
├── backend/
│   ├── src/
│   │   ├── main/
│   │   │   ├── java/com/unisystems/pos/
│   │   │   └── resources/
│   │   └── test/
│   │       └── java/com/unisystems/pos/
│   └── pom.xml
├── project-planning/
├── uml-planning/
└── README.md
```

The Java package prefix `com.unisystems.pos` is illustrative; replace it with UniSystems' approved reverse-domain package name before creating the project. Maven is shown as a conventional build option; Gradle is also reasonable if the team standardizes on it.

## 3. Frontend `src` responsibilities

```text
frontend/src/
├── assets/
│   └── catalog/               # imported product photos bundled by the frontend build
├── app/
│   ├── AppProviders.tsx       # authentication, query, theme and app-level providers
│   └── AppShell.tsx           # shared authenticated layout/navigation
├── components/
│   ├── Button.tsx
│   ├── Dialog.tsx
│   ├── FormField.tsx
│   ├── LoadingState.tsx
│   └── ErrorState.tsx
├── features/
│   ├── auth/
│   │   ├── LoginPage.tsx
│   │   ├── authApi.ts
│   │   └── authTypes.ts
│   ├── catalog/
│   │   ├── ProductListPage.tsx
│   │   ├── ProductForm.tsx
│   │   ├── ProductSearch.tsx
│   │   └── catalogApi.ts
│   ├── pos/
│   │   ├── CheckoutPage.tsx
│   │   ├── ProductLookup.tsx
│   │   ├── Basket.tsx
│   │   ├── BasketLine.tsx
│   │   ├── TenderDialog.tsx
│   │   ├── ReceiptView.tsx
│   │   └── posApi.ts
│   ├── inventory/
│   │   ├── StockOverviewPage.tsx
│   │   ├── ReceiveDeliveryPage.tsx
│   │   ├── StockCountPage.tsx
│   │   ├── RecordWasteDialog.tsx
│   │   └── inventoryApi.ts
│   ├── shifts/
│   │   ├── OpenShiftPage.tsx
│   │   ├── CloseShiftPage.tsx
│   │   └── shiftsApi.ts
│   └── reports/
│       ├── SalesReportPage.tsx
│       ├── StockMovementReportPage.tsx
│       └── reportsApi.ts
├── routes/
│   └── routes.tsx             # route definitions and protected route boundaries
├── services/
│   ├── httpClient.ts          # API base URL, auth headers, safe error normalization
│   └── apiErrors.ts
├── hooks/
├── types/
│   └── api.ts                 # shared frontend API types, not database entities
├── utils/
│   ├── currency.ts
│   ├── quantity.ts
│   └── validation.ts
├── styles/
│   ├── tokens.css
│   └── global.css
├── App.tsx
└── main.tsx
```

Keep UI components focused. `CheckoutPage` coordinates the checkout experience; it must not calculate authoritative tax, decide tenant access, or directly update stock. `posApi` submits a sale command and renders the server result. Do not duplicate backend business rules as trusted client logic.

Import product photos from `src/assets/catalog/` using lowercase kebab-case filenames so the frontend build resolves and fingerprints them consistently across operating systems. Reserve `public/` for files that must be served from a fixed root URL, such as the favicon.

## 4. Backend `src` responsibilities

```text
backend/src/main/java/com/unisystems/pos/
├── PosApplication.java
├── config/
│   ├── SecurityConfig.java
│   ├── WebConfig.java
│   └── OpenApiConfig.java
├── security/
│   ├── AuthenticatedUser.java
│   ├── CurrentUserProvider.java
│   └── RolePolicy.java
├── tenant/
│   ├── TenantContext.java
│   ├── TenantResolver.java
│   └── TenantAccessPolicy.java
├── business/
├── branch/
├── catalog/
│   ├── ProductController.java
│   ├── ProductService.java
│   ├── ProductRepository.java
│   ├── Product.java
│   ├── ProductRequest.java
│   └── ProductResponse.java
├── sales/
│   ├── SaleController.java
│   ├── SaleService.java
│   ├── SaleRepository.java
│   ├── Sale.java
│   ├── SaleLine.java
│   ├── Tender.java
│   ├── CompleteSaleRequest.java
│   ├── SaleResponse.java
│   └── SaleIdempotencyService.java
├── inventory/
│   ├── InventoryService.java
│   ├── StockMovement.java
│   ├── StockMovementRepository.java
│   ├── DeliveryService.java
│   └── StockCountService.java
├── register/
├── reporting/
├── audit/
├── payments/
│   ├── PaymentGateway.java
│   └── PaymentResult.java
└── shared/
    ├── ApiError.java
    ├── Money.java
    └── UnitOfMeasure.java

backend/src/main/resources/
├── application.yml
└── db/migration/
    ├── V1__create_tenant_and_branch.sql
    ├── V2__create_users_and_memberships.sql
    ├── V3__create_catalog.sql
    ├── V4__create_register_and_sales.sql
    └── V5__create_inventory_and_audit.sql

backend/src/test/java/com/unisystems/pos/
├── catalog/
├── sales/
├── inventory/
├── tenant/
└── reporting/
```

This is a capability-oriented example. A class should exist only when it supports an approved requirement. Keep controllers thin: parse/validate requests, call application services, and map results. Services enforce business rules and transaction boundaries. Repositories handle persistence. Domain entities must not be returned directly as public API responses.

## 5. Database and migration source

PostgreSQL schema changes should use ordered migrations under `backend/src/main/resources/db/migration/`. Do not rely on automatic production schema generation. Use database constraints for key relationships and uniqueness, including tenant-scoped SKU/barcode rules and a unique `(tenant_id, idempotency_key)` for sale submission. Decide final constraints and indexes during database design.

Minimum logical MVP data areas:

- tenant, branch, user membership, role/access assignment
- product, barcode, unit/conversion, price and tax configuration, branch stock and reorder levels
- register and register shift
- sale, sale line, tender, refund/void
- stock movement, supplier, delivery and delivery line
- audit event

Keep test fixtures separate from real store data. Never commit production credentials or personal/customer exports.

## 6. API boundary examples

Proposed resource shapes, subject to API design:

```text
POST   /api/v1/sales                    # complete sale; idempotency key required
GET    /api/v1/products?query=...       # tenant/branch-authorized product search
POST   /api/v1/products                 # manager/admin product creation
POST   /api/v1/deliveries               # receive stock
POST   /api/v1/stock-counts             # submit/review count adjustment
POST   /api/v1/waste-records            # record produce loss
POST   /api/v1/register-shifts          # open a shift
POST   /api/v1/register-shifts/{id}/close
GET    /api/v1/reports/sales
GET    /api/v1/reports/stock-movements
```

All routes require authenticated tenant context except explicitly public health or sign-in endpoints. Validate authorization, branch membership, units, amounts, and state transitions server-side. Return stable error codes suitable for the UI; do not expose stack traces or sensitive provider responses.

## 7. Minimum source-level tests

- Frontend tests for exact barcode/SKU matching (including unknown scans never adding a product), typed product search, basket editing, stock-limit and reorder-threshold behavior, checkout validation, loading/error states, and role-based navigation.
- Backend unit tests for price/tax/quantity rules, permissions, refund rules, and stock movement calculations.
- Backend integration tests for sale transaction atomicity, idempotency, migrations, tenant scoping, and delivery/count/waste behavior.
- API/end-to-end tests for opening-stock setup, cashier checkout and retry, manager receiving/waste, shift close, and reports.
- Negative security tests that attempt cross-tenant access through direct IDs, filters, and exports.

## 8. Build only in this order

Create the repository scaffold and CI checks first, then implement the smallest vertical path:

1. Sign-in, tenant/branch context, and product lookup.
2. Register shift open and cash checkout.
3. Durable sale/tender/stock transaction, idempotency, and receipt.
4. Delivery, count, waste, and stock movement view.
5. Shift close and core reports.
6. Confirmed hardware/payment integration and pilot hardening.

Do not create empty packages for every future SaaS feature. Keep the structure extensible, but implement only approved MVP work.
