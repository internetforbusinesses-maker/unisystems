# UniSystems Retail POS

UniSystems is being developed as a configurable retail point-of-sale and operations platform for multiple businesses. Ubuntu Jwa Batho is the proposed first pilot, not the limit of the product.

## Current status

**Product version:** frontend package `0.1.0` (local MVP implementation; not a production release). The repository contains an authenticated, API-connected retail workspace and a separate in-memory demo preview. This is not a production POS or an accepted pilot release.

The latest feature inventory, deployment status, known limitations, and next MVP work are tracked in [Progress](progress/README.md) and [the current status report](progress/2026-12-14-mvp-status.md).

## Demo preview features

- Responsive POS checkout, product search, basket management, simulated tenders, and customer receipt preview.
- Product catalogue, sales history, stock controls, supplier purchase orders, and partial receiving workflows.
- Sale-linked partial returns with per-line condition, stock disposition, recorded refund/credit/exchange intent, and return history.
- Overview and date-filtered reports for sales less returns, product/cashier return performance, register attribution, and stock dispositions.
- Cashier account performance with daily, weekly, and monthly sales/returns trend lines; inventory activity includes product imagery.
- Store/receipt settings and current-register cashier assignment for preview transactions.

The demo is browser-memory-only, resets on refresh, and uses simulated tender. It is not a system of record and must not be used for real business transactions.

## API-backed local workspace

The authenticated workspace connects to the Spring Boot API for branch/register selection, shifts, cash checkout, catalogue and staff administration, stock movements, delivery receiving, returns, and sales reports. Sales, tenders, stock movements, returns, and audit events are persisted locally and scoped by tenant/branch authorization. Cash checkout, returns, deliveries, and stock adjustments use idempotency keys.

The PostgreSQL migrations have not been verified against a PostgreSQL instance. This implementation is not ready for a live pilot: external payment/refund settlement, approved tax and return rules, first-login password changes, login throttling, cash-refund reconciliation evidence, and operational release controls remain incomplete.

## Run the frontend locally

Requirements: Node.js and npm.

```powershell
cd frontend
npm ci
npm run dev
```

For a production build:

```powershell
npm run build
```

## Cloudflare Pages preview

The frontend is a Vite static site. Configure the Git-connected Pages project with:

| Setting | Value |
|---|---|
| Production branch | `main` |
| Root directory | `frontend` |
| Build command | `npm run build` |
| Build output directory | `dist` |

The project owner reports configuring Cloudflare Pages for this frontend. A deployed URL and successful latest-deployment check are not recorded here. Pages serves only the frontend; the Spring Boot API and PostgreSQL database are not deployed by this Pages project. This preview must not be used for real customer, payment, or store records.

## Backend foundation

The Java/Spring Boot API and local setup/test commands are documented in [backend/README.md](backend/README.md). Review the [MVP definition](project-planning/09-mvp-product-definition.md), [feature backlog](project-planning/10-mvp-feature-backlog.md), and [progress report](progress/2026-12-14-mvp-status.md) for scope, remaining gaps, and release gates.

## Administration and security design

The proposed tenant role/permission model, role workflows, platform administration, default-deny support access, server-side authorization, and vendor-neutral network topology are documented in [Platform Administration](platform-administration/README.md). Editable role, access-object, authorization-flow, and network diagrams are indexed in [UML Role and Access Diagrams](uml-planning/uml-venn-flowcharts/README.md). These are target-design proposals; the current local API roles and known gaps remain as described in [backend/README.md](backend/README.md).
