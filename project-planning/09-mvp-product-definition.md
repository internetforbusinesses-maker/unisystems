# UniSystems — MVP Product Definition

**Status:** Proposed MVP — business approval required  
**Version:** 0.1  
**Product:** Multi-tenant SaaS POS and retail management platform; Ubuntu fresh-produce business as proposed first pilot

## 1. What we are building first

The Minimum Viable Product (MVP) is a working web-based retail POS for a controlled first-customer pilot with Ubuntu. It will let authorised staff maintain a configurable product catalogue, open a register shift, record sales, track stock received/sold/lost/counted, close a shift, and review basic operational reports. The product model should support general retail; produce-specific unit, weight, and spoilage behaviors are validated through the Ubuntu pilot.

The first release is **single-customer for the pilot, but tenant-aware by design**. Ubuntu is the first tenant; business records are scoped to a tenant from the start so the product can later serve other retailers without rewriting every data query. Self-service sign-up, automated subscription billing, and public SaaS onboarding are not required to prove the retail workflow.

The MVP is online-first. Offline checkout is deferred until the business defines outage expectations, allowed tender types, stock conflict rules, and device security. The cashier must receive a clear error rather than a false confirmation if a transaction cannot be durably saved.

## 2. Why this is the right first release

The core product uncertainty is whether one connected workflow can make checkout, stock movement, loss tracking, and reporting reliable for a real retailer. Ubuntu provides the first pilot context. These capabilities form the basis for the larger SaaS product. Delivering them first:

- Tests the most important daily workflow with real staff and produce.
- Establishes a single, auditable source for sales and inventory movements.
- Addresses the stated stock and financial visibility problems directly.
- Limits early cost by deferring complex features and provider decisions.
- Creates a tenant-aware foundation while avoiding premature self-service SaaS billing.

The MVP should prove reliable business outcomes, not maximize feature count.

## 3. MVP users and result

- **Cashier:** signs in, opens a shift, scans/searches products, records quantities and agreed weight precision for products sold by weight, records supported tender, completes sale, issues receipt, and closes or hands over a shift.
- **Manager:** maintains products/prices, receives deliveries, records counts and waste, authorises selected corrections, and reviews branch reports.
- **Owner/administrator:** completes business, branch, and register setup in Settings; approves required business settings, grants staff roles, and reviews sales, stock, loss, and product performance.

**Target result:** The first pilot customer can conduct the agreed store transactions and reconcile the resulting sales and stock history without using a separate spreadsheet as the system of record for those MVP workflows.

## 4. In scope

1. Secure sign-in and cashier/manager/administrator permissions.
2. Pilot business, branch, and register setup through a guided Settings workflow; tenant-scoped data model.
3. Product catalogue with SKU/barcode, name, category, active status, price, optional cost, tax category, stock unit, selling unit, explicit conversions, and an optional branch reorder level.
4. Product scan/search and basket checkout. Scans resolve an exact active barcode or SKU; typed search requires selecting a result. Quantity and weight entry use agreed precision for products sold by weight.
5. Cash tender; one approved electronic payment flow only if the provider and hardware are selected and tested. Never treat manually typed card details as payment authorization.
6. Receipts with business-approved content.
7. Register shift open/close, expected totals, counted amount, and variance record.
8. Durable sale, sale-line, tender, and stock movement records with audit history.
9. Delivery receiving, stock count adjustment, waste/spoilage, and low-stock view.
10. Basic sales, refunds, stock movement, waste, and product-performance reports.
11. Automated tests, staging deployment, backups, restore test, staff training, and pilot support.
12. Pre-opening setup checklist: guide authorized staff through business/branch/register configuration, approved receipt/tax/currency settings, catalogue validation, opening-stock loading and reconciliation, and sign-off before the first live shift.

## 5. Explicitly deferred

- Offline checkout and offline payment authorization.
- Self-service SaaS registration, online subscription billing, plan changes, and automated tenant provisioning.
- Multiple customer tenants in the production pilot; tenant separation must still be implemented and tested before any external customer is onboarded.
- Full accounting, tax filing, payroll, supplier payments, ecommerce, delivery management, loyalty, advanced promotions, and forecasting.
- Advanced purchasing/replenishment, multi-branch transfers, complex batch traceability, and expiry forecasting unless discovery establishes a launch-critical need.
- Hardware models, payment terminals, currencies, or tax behaviors not validated with the pilot customer.

## 6. Proposed delivery sequence

No calendar duration is committed because team capacity, integrations, and business availability are not yet known.

| Increment | Build | Why this order / exit evidence |
|---|---|---|
| 0. Validate | Observe store work; confirm product units, tax, receipts, devices, tenders, and current stock process. | Prevents building incorrect checkout and stock rules. Business owner signs off MVP decisions. |
| 1. Foundation | React app, Java/Spring Boot API, PostgreSQL, migrations, sign-in, tenant/branch authorization, CI and staging. | Establishes security and delivery foundations before storing business transactions. |
| 2. Catalogue and register | Product setup, units/prices, Settings-based business/branch/register setup, pre-opening checklist, register shift open/close, scanner/search UI. | Creates valid products and operational context for sales; confirms required setup before the first live shift. |
| 3. Checkout | Basket, totals, approved tender flow, sale transaction, stock decrement, receipt, void/refund rules. | Delivers the primary customer-facing business workflow. |
| 4. Stock control | Delivery receipt, counts, adjustments, waste, low-stock view, audit trail. | Explains stock changes that sales alone cannot account for. |
| 5. Reports and pilot | Sales, stock, waste, product reports; pilot data setup, training, acceptance, and support. | Confirms whether the MVP solves the business problem in real store use. |

Each increment includes validation, authorization, error handling, tests, and documentation; those are not separate end-of-project features.

## 7. Proposed pilot operating rules

These are safe implementation defaults for product-owner approval during discovery; they are not approved business policy until recorded in the decision register.

- A scan adds a product only on an exact active barcode/SKU match. Unknown or ambiguous codes never add the first search result.
- Do not silently sell below zero stock. The initial default is to block a sale that exceeds available stock; any manager override must be explicitly approved, reasoned, and audited.
- Retried sale submissions use the same idempotency key and return the original result. An unknown response must not prompt a second sale.
- A completed sale is never deleted. A refund or reversal links to the original sale, records actor and reason, and records the corresponding tender and stock treatment.
- Standard configured prices are used. Manual discounts or price overrides are excluded unless the pilot owner approves and defines permission and audit rules.
- Cash is the required tender. An electronic tender is included only after provider, terminal, refund, and failure behavior are selected and tested.

## 8. MVP success and go/no-go

Before the pilot, record a baseline and agree target values for:

- Checkout completion time and failed/abandoned transaction rate.
- Percentage of sales with matching stock movement.
- Stock count variance and recorded waste.
- Time required for shift close and routine reporting.
- User task success and critical support incidents.

Targets must be agreed with the pilot owner after baseline observation; do not treat unapproved numeric targets as commitments.

**Go-live minimum:** the product owner accepts all Must requirements; required Settings setup and the catalogue/opening-stock checklist are validated and signed off; tenant-isolation and transaction-integrity tests pass; supported hardware/tender workflow is verified; no unresolved critical/high data-integrity or security defect remains; backup restoration has been demonstrated; store staff are trained; and support ownership is named.

## 9. Decisions blocking a final MVP baseline

Resolve and record in `07-risks-assumptions-decisions.md`:

- Store/branch and register count for the pilot.
- Products sold by each, pack, weight, and required precision/conversions.
- Currency, tax, receipt content, and accountant-approved costing method.
- Required tender types and payment provider/terminal.
- Actual scanners, scales, printers, cash drawers, and supported devices.
- Whether sales that exceed available stock are blocked or may receive an audited manager override.
- Refund/void policy, including partial refunds, restocking treatment, and provider reversal behavior.
- Whether manual discounts or price overrides are required for the pilot.
- Opening-catalogue and stock-loading format, responsibility, and reconciliation sign-off.
- Baseline observation period and measurable pilot success targets.
- Whether offline operation is a launch requirement.
- Team capacity, budget, target dates, hosting region, availability, and recovery targets.

## 10. MVP boundary rule

A feature belongs in the MVP only if it is required to complete the agreed pilot workflow, meet a legal/security/operational gate, or measure the business outcome. A feature that is merely desirable goes into the post-MVP backlog with a reason and a decision owner.
