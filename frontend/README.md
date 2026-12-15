# UniSystems Frontend

React, TypeScript, and Vite frontend for the UniSystems retail POS. Package version `0.1.0` contains an API-backed local retail workspace and a separate, responsive browser-only demo preview with checkout, catalogue, inventory, supplier-order, sales, returns, overview, reporting, settings, and cashier views. The API-backed manager workspace includes branch-scoped overview/reporting, active-shift reconciliation, and durable supplier orders with partial receipts.

## Preview limitations

The demo preview is not connected to the Spring Boot API. Its products, settings, purchase orders, stock movements, sales, and returns are held in React memory and reset on refresh. The return screen links partial item quantities to a completed sale, calculates remaining refundable value after allocated discounts, records item condition and stock disposition, and adds sellable returns back to in-memory stock. Quarantined, supplier-returned, and written-off items are recorded as dispositions without increasing sellable stock. Preview overview and reports subtract recorded return value from net sales, attribute return value to the original sale cashier/register, and show dispositions; the cashier account has daily, weekly, and monthly trend views. Preview inventory activity includes product images.

These are preview calculations, not a financial or inventory system of record. Payment methods are simulated; tax, return policy enforcement, manager approvals, actual payment refunds, store-credit issuance, exchanges/replacement-sale linking, durable quarantine stock, supplier returns, and audit history are not connected. Cashier assignment is a preview label, not a verified identity or permission. Do not use the preview to process real sales or retain business records.

The API-backed supplier-order workflow persists purchase orders and partial receipts, and posts receipt costs, delivery records, stock balances, movements, and audit events transactionally. It records an internal order only; it does not transmit orders to suppliers or make payments. The manager return workflow is role-restricted, but does not yet include a separate approval queue or owner-defined thresholds. Targets, goals, forecasts, full accounting, and margin reporting remain deferred.

The Overview, Reports, Returns, and cashier account pages summarize only the data created in the current preview session. Cashier return financials follow the original sale; the cashier who processed a return is separately shown in the return activity. These are not audited, durable business reports.

## Development

From this directory:

```powershell
npm ci
npm run dev
```

Create and verify a production build with:

```powershell
npm run build
```

For Cloudflare Pages, use the repository root directory `frontend`, build command `npm run build`, and output directory `dist`. Pages deploys this frontend only; it does not deploy the Java API or PostgreSQL.

Imported product photos belong in `src/assets/catalog/`; use lowercase kebab-case filenames and reference them from product data with static imports so Vite includes and fingerprints them in production builds. Keep `public/` for root-addressable static files such as the favicon.

See the [MVP source structure](../project-planning/11-mvp-source-structure.md), [backend setup](../backend/README.md), and [current progress report](../progress/2026-12-14-mvp-status.md). Cloudflare Pages deployment is frontend-only; no deployed URL or live deployment verification is recorded yet.
