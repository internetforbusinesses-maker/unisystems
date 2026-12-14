# UniSystems: SaaS Retail Platform Blueprint

## 1. Overview

UniSystems is a proposed cloud-based point-of-sale and retail management platform for independent retailers and growing businesses. It is designed to support different retail sectors through configurable products, units, pricing, tax settings, branches, and workflows. Ubuntu, a fresh-produce retailer, is the proposed first pilot customer—not the platform's brand or only target business.

The platform should make checkout faster and give each business reliable information about sales, stock movement, and product performance. Fresh-produce workflows such as unit conversions, spoilage, and best-before tracking should be configurable capabilities, not assumptions that every customer sells vegetables. UniSystems is a multi-business **software-as-a-service (SaaS)** product: each retailer uses the hosted service through a browser and pays a subscription instead of installing and maintaining its own server.

This document describes a recommended product and build plan. It is not a description of a completed application.

**Implementation status:** A browser-based frontend preview and an initial tenant-aware Spring Boot API foundation now exist. The preview includes checkout, catalogue/inventory workflows, sale-linked returns, return-aware overview and reports, and cashier performance screens, but these still use in-memory state. The API does not provide sale/return persistence, payment refunds, or inventory transactions. This is a product preview, not a production release. See the [progress log](progress/README.md) for deployment evidence, what is implemented, and what remains.

## 2. Business problems and goals

Retailers need to connect checkout, inventory, staff activity, and reporting. Common problems include:

- Sales, stock counts, deliveries, and adjustments are recorded in disconnected systems or spreadsheets.
- Owners cannot easily explain stock differences, compare branches, or identify high- and low-performing products.
- Manual checkout and reconciliation create delays and avoidable errors.
- Selling prices and purchase costs change, making sales totals alone a poor measure of product performance.
- Different retail sectors need different units, loss reasons, and stock rules; a rigid one-size-fits-all workflow is difficult to adopt.

Some customers, including the proposed fresh-produce pilot, also need weight-based selling, spoilage recording, and optional batch/best-before tracking. These should be configurable capabilities rather than assumptions imposed on every retailer.

UniSystems should help retailers:

1. Record each sale and update stock consistently.
2. Record deliveries, transfers, stock counts, spoilage, and other adjustments with reasons.
3. See sales, estimated cost of goods sold, gross profit, and stock value by product and date.
4. Identify fast-selling, low-margin, slow-moving, and frequently wasted products.
5. Improve purchasing and reduce avoidable stock-outs and spoilage.
6. Review activity by branch, register, cashier, and shift.

The POS can support operational and management reporting, but it is not automatically a replacement for accounting, payroll, or tax-advice software.

## 3. Users and main workflows

- **Owner/administrator:** configures the business, branches, products, staff, permissions, tax settings, and subscription; reviews business-wide reports.
- **Manager:** receives deliveries, checks stock, records waste and adjustments, manages prices, and closes or reviews register shifts.
- **Cashier:** opens a shift, scans or searches for products, records quantities and payment, and issues receipts.

### Checkout

The cashier scans a barcode or searches for a product, enters quantity or weight, confirms the price and any authorised discount, records the tender, and completes the sale. The system issues a receipt and records the sale and its stock movement together.

### Stock receiving and control

When a delivery arrives, an authorised user records supplier, product, quantity, unit, purchase cost, and (where useful) a batch or best-before date. The system increases stock and preserves the movement history. Stock counts, spoilage, damage, and corrections are recorded as separate, reasoned movements rather than silent edits.

### Reporting

Owners and managers can review sales before returns, recorded return value, net sales after returns, discounts, stock on hand, stock movements, waste, and low-stock alerts by date, product, branch, register, and cashier. Return value should be attributed to the cashier/register on the original sale for sales-performance reporting, while the actual return processor remains a separate audit actor. Reports should show how cost and profit are calculated, since changing purchase costs affect the result. A recorded return is not proof that a payment provider transferred a refund.

### Returns and stock disposition

Find the completed sale, select only quantities still eligible for return, record reason/condition, and choose a disposition for each line: return to sellable stock, quarantine, return to supplier, or write off. Calculate the return value from the original sale line and discount allocation; retain a traceable return reference and separate the refund/credit/exchange decision from the stock decision. Only an approved sellable restock increases available stock. The backend must enforce return policy and permissions, persist return and stock ledger changes consistently, and integrate provider refunds explicitly; preview UI entries are not authoritative records.

## 4. Configurable retail and fresh-produce requirements

Product setup should support each, pack, weight, or other configured units where the retailer needs them. The design must distinguish stock units from selling units and define conversions explicitly; for example, a produce customer may configure a crate-to-kilogram conversion. Avoid assuming every product has a fixed weight.

Support barcode lookup, variable-weight products, configurable units and price rules, and optional batch/best-before tracking. Use a consistent stock valuation method agreed with the business and its accountant. For products tracked by expiry, highlight stock that should be sold first (FEFO: first-expiring, first-out). Record spoilage and other losses with a reason so reports can distinguish sales from waste.

Tax rates, currency, rounding, and receipt requirements should be configurable for the operating country and reviewed by a qualified local accountant. Do not hard-code tax rates or treat gross sales as profit.

## 5. Recommended technology and why

| Technology | Use | Why |
|---|---|---|
| React | Browser user interface | Component-based screens work well for checkout, product search, stock management, and reports. |
| HTML | Page structure and accessible controls | Provides semantic, browser-native structure for the React interface. |
| CSS | Layout and visual design | Supports responsive screens for tills, tablets, and management devices. |
| Java with Spring Boot | Backend API and business rules | Provides a mature framework for authentication, validation, database access, and maintainable business services. |
| PostgreSQL | Persistent database | Relational transactions and constraints help protect sales, stock, and financial records. |

Use **TypeScript** with React if possible. It adds static checking to JavaScript and helps catch errors as the application grows. Use HTML and CSS through the React application; they are not alternatives to React.

Begin with a **modular monolith**: one Java backend and one database, organised into clear areas such as users, products, sales, inventory, reporting, and subscriptions. This is less costly and easier to operate than microservices for an initial product. Separate services only if real scale or team needs require it.

## 6. SaaS design

Each subscribing retailer is a **tenant**. Every business-owned record must be associated with its tenant, and branch-specific records must also identify a branch. The backend must enforce tenant and role permissions on every request; it must not trust a tenant identifier supplied by the browser. Add automated tests proving that one retailer cannot view or change another retailer's information.

Likely core records include:

- Tenant, subscription, user, role, branch, and register
- Product, barcode, unit, price, tax category, and supplier
- Sale, sale line, tender, return/refund, return line/disposition, and register shift
- Stock balance, stock movement, delivery, batch, and waste record
- Audit event and, if offline sales are supported, synchronisation operation

Keep completed sales, returns, and stock movements as durable records. A return must reference the original sale and item lines, retain the original sale cashier/register attribution plus the return processor, and record reason, condition, quantity, disposition, value, and settlement status. Correct mistakes through refunds, voids, or compensating movements so the audit history remains clear. Apply each approved return and its stock-ledger changes atomically; external payment-refund outcomes need explicit pending/succeeded/failed state and reconciliation.

For subscriptions, define plans and limits clearly—for example, branches, registers, or users. Keep subscription billing separate from retail checkout payments. Use a payment provider for card processing and do not store card numbers or security codes in the POS.

## 7. Security, offline use, and reliability

- Use secure sign-in, role-based permissions, and stronger authentication for owners and administrators.
- Use encrypted connections, protected secrets, database backups, and tested restore procedures.
- Record an audit trail for refunds, voids, discounts, stock adjustments, and permission changes.
- Collect only necessary customer information and meet applicable privacy and data-protection requirements.
- Monitor errors, availability, failed backups, and synchronisation problems.

Offline checkout can help during internet outages, but it adds complexity. If required, store only the product and settings data needed by an authorised register, queue sales locally, and synchronise them safely when the connection returns. Give each queued operation a unique ID so retries cannot create duplicate sales. Explain clearly to staff when the register is offline. Do not claim that card authorisation works offline unless the chosen payment provider supports it.

## 8. Build process

### Phase 1 — Confirm requirements

Interview representatives of the first pilot customer and, where possible, other target retailers. Observe checkout, deliveries, stock counts, waste recording, and cash-up. Confirm branches, devices, scanners, scales, receipt printers, payment methods, units, tax requirements, and reports. Agree on common platform capabilities versus pilot-specific configuration.

### Phase 2 — Design and prototype

Map the checkout and stock workflows. Define product units and conversions, stock valuation, permissions, tenant separation, and acceptance criteria. Prototype barcode scanning, weighing, and receipt printing using the hardware the business expects to use.

### Phase 3 — Create the foundation

Set up the React application, Java/Spring Boot API, PostgreSQL database, and development/staging/production environments. Add database migrations, sign-in, tenant context, logging, automated tests, and a repeatable deployment process.

### Phase 4 — Build in end-to-end increments

1. Business, branch, users, roles, and product catalogue.
2. Checkout, tenders, receipts, and register shifts.
3. Atomic sales and stock movements, refunds, and audit history.
4. Deliveries, suppliers, stock counts, waste, and low-stock alerts.
5. Sales, stock, and product-performance reports.
6. Subscription management and, if required, offline synchronisation.

For each increment, build and test the interface, API, database behavior, permissions, and error handling together.

### Phase 5 — Test and pilot

Test business rules, API/database behavior, and complete cashier workflows. Include tenant-isolation tests, concurrent sales, duplicate retries, refunds, unit conversions, stock adjustments, and connectivity loss if offline mode is included. Pilot with Ubuntu staff and real store hardware; fix product-wide workflow issues before onboarding additional retailers.

### Phase 6 — Launch and improve

Deploy through reviewed, repeatable pipelines. Monitor performance and errors, back up data, test restoration, train staff, and provide a support process. Use feedback and business measures to prioritise later releases.

## 9. Measures of success

Track checkout time, failed or corrected sales, stock variance, recorded waste, stock-outs, time spent on cash-up, gross margin by product, and customer retention. Compare these with a baseline before rollout. The system is successful when it improves daily operations and gives the business trustworthy information—not merely when it has many features.

## 10. Decisions to confirm

Before implementation, confirm the first target customers, number of branches, country and tax requirements, currency, supported hardware, payment provider, offline needs, stock valuation method, essential reports, subscription plans, and support expectations. These decisions affect the design, cost, and delivery schedule.
