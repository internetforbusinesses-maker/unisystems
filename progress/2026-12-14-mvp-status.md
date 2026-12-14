# UniSystems MVP Status

**Updated:** 14 December 2026
**Product version:** Frontend package `0.1.0`
**Release state:** Local API-backed MVP implementation plus browser-only demo preview; not pilot-ready or production

## Product direction

UniSystems is intended to become a resellable, multi-tenant SaaS POS and retail operations platform for varied retailers. Ubuntu Jwa Batho is the proposed first pilot, not the product boundary. Sector-specific requirements (for example produce weights, units, spoilage, and expiry tracking) should be configurable rather than forced on every tenant. The proposed build direction remains a React/TypeScript frontend, Java/Spring Boot modular-monolith API, and PostgreSQL; subscription billing is separate from in-store payments. Self-service subscription sales, offline checkout, and broad integrations remain future decisions, not implemented capabilities.

## Implemented

### Browser preview

- Responsive UniSystems workspace and mobile navigation.
- POS product search, basket, quantity handling, checkout review, simulated cash/card/mobile/voucher tenders, and receipt preview.
- Product catalogue management and sales history.
- Inventory controls for stock movements, low-stock visibility, supplier purchase orders, and partial delivery receiving.
- Sale-linked partial returns: remaining line quantity/value checks, reason, condition, disposition (sellable restock, quarantine, supplier return, write-off), intended original-tender refund/store credit/exchange, return history, and CSV export.
- Sale lines snapshot the stock quantity and stock unit used at checkout so later returns can use the original conversion; a sellable restock is blocked if the product's stock unit has since changed.
- Sellable return dispositions increase in-memory product stock; other dispositions are recorded but excluded from sellable stock. Return movements and disposition totals appear in inventory/reports.
- Overview reports sales before returns, recorded return value, and net sales after returns; product performance and weekly trends reflect returns.
- Filtered reports distinguish sales before returns, recorded return value, net sales, product sold/returned/net quantities, cashier/register performance, and return stock dispositions; CSV exports cover returns/cashier/stock.
- Store and receipt settings, including a cashier label assigned to the currently configured register.
- Cashier account page shows sales before returns, return value against that cashier's original sales, net sales, product sales/returns, return activity, and a daily/hourly, weekly, or current-calendar-month line chart.
- Inventory recent stock activity displays the associated product image.

All browser workflows use session-only application state. Data is lost when the page is refreshed; no payment provider or tax calculation is active. The refund/store-credit/exchange selection is an intended outcome only: the preview neither transfers funds nor issues credit, enforces policy/approval, links replacement sales, nor records provider settlement. Cashier return performance is attributed to the original sale cashier/register; the actual return processor is retained separately for activity.

### API-backed retail workspace

- The local React workspace authenticates against the API; the old in-memory workflow is explicitly separated as a demo preview.
- API-backed workflows include shifts, cash checkout, returns, product and staff administration, stock movements, delivery receiving, and sales reports.
- Migration V3 adds idempotency storage for stock adjustments; sale, return, delivery, and stock-adjustment retries reject a reused key with a different payload.
- Passing H2 tests and frontend builds verify application behavior, but do not validate PostgreSQL migrations or a hosted deployment.

- Spring Boot/Maven backend with a checked-in Maven Wrapper.
- PostgreSQL migration for tenants, branches, staff users, tenant memberships, and products.
- Optional first-tenant/bootstrap-admin setup through environment variables; passwords are BCrypt-hashed.
- Short-lived signed bearer-token login with tenant membership and role claims.
- Authenticated current-session endpoint.
- Tenant-scoped product listing/search and manager/admin product creation; tenant ID comes from the signed token, not request data.
- Integration coverage for login, tenant-separated catalog results, and cashier/admin access.

The authenticated live workspace is connected to the API for shifts, cash checkout, returns, catalogue, stock movements, deliveries, staff administration, and sales reporting. The legacy in-memory experience remains available only as a clearly labeled demo preview.

## Deployment and verification

- Source repository: `https://github.com/internetforbusinesses-maker/unisystems`, branch `main`.
- The project owner reported completing Cloudflare Pages setup for the `frontend` Vite site. No deployed `pages.dev` URL or successful current deployment verification is recorded.
- Pages hosts only the frontend; it does not host the Spring API or PostgreSQL database. No API/database production environment is recorded.
- The return-aware KPI, report, cashier chart, and inventory-image changes are local working-tree changes based on `cfb96fc`; they are not yet committed, pushed, or deployed.
- `npm run build` from `frontend\` passed on 14 December 2026 after the return-aware frontend changes.
- Backend `.\mvnw.cmd -q verify` passed using H2-backed API integration tests. A live PostgreSQL migration run was not performed in the development environment.

## Not ready for a live pilot

- The PostgreSQL migration has not been run against PostgreSQL; H2 test success does not validate the production database engine.
- Login throttling and enforced first-login password change for administrator-created staff accounts are not implemented; add these before exposing the API to untrusted networks or onboarding a live team.
- Cash refunds are recorded from an explicit cashier confirmation, but the workflow has no independent cash-custody approval or reconciliation evidence; do not treat this as provider settlement.
- External payment authorization/refunds, tender settlement/reconciliation, approved tax calculation, and production receipt printing are not implemented.
- Business return policy, store-credit ledger, exchange/replacement-sale linking, and a durable quarantined-stock balance remain unimplemented or undecided.
- Full stock-count review/approval, audit-event browsing, cashier trend charts and date-filtered reports in the live workspace, and live inventory product images remain gaps.
- SaaS subscription billing/onboarding, production/staging hosting, backups and restore evidence, monitoring, support ownership, hardware validation, and go-live approvals are outstanding.
- Deployed URL verification, PostgreSQL migration/restore testing, staging, monitoring, support, hardware, payment, tax, and operational go-live approvals remain outstanding.

Self-service SaaS signup and subscription billing are deferred in the proposed MVP definition; they are not required to validate the first pilot workflow.

## Next priorities

1. Verify and record the Pages deployment URL and current status; do not imply that a static preview is production.
2. Run and validate the migration against PostgreSQL; establish repeatable database test and local development setup.
3. Connect frontend sign-in and product catalogue to the API while keeping preview/demo mode clearly separated.
4. Implement idempotent, transactional sales, tenders, inventory ledger, return/refund, stock-disposition, and audit APIs; explicitly model external refund settlement and retry behavior.
5. Add register shifts, authorized staff management, and durable cashier/management reporting sourced from API records.
6. Complete pilot policy decisions, integration/security tests, backup/restore, operational readiness, and release gates before processing real transactions.
