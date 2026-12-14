# UniSystems — MVP Feature Backlog

**Status:** Proposed backlog; product-owner prioritisation required  
**Version:** 0.1

Priorities: **M** = Must for MVP; **M\*** = becomes Must if the pilot customer confirms the capability is required; **S** = Should if confirmed in discovery; **D** = Deferred. Acceptance criteria below are initial and must be refined with the pilot customer and checked for platform-wide applicability.

## Epic A — Identity and store setup

| ID | Priority | Feature | Acceptance criteria |
|---|---|---|---|
| MVP-01 | M | Staff sign-in and sign-out | Unauthenticated users cannot use protected functions; session expiry and sign-out are handled clearly. |
| MVP-02 | M | Role and branch permissions | Cashier, manager, and administrator permissions are enforced by the API, not only hidden in the UI. |
| MVP-03 | M | Business, branch, and register setup | An authorized owner/administrator can complete business profile, branch, and register settings in a guided Settings section; configure timezone, currency, receipt details, and only approved tax settings; see required setup status and validation errors. The UI is a section/workflow, not a required new top-level navigation item. |
| MVP-04 | M | Tenant scoping | Every business-owned request is scoped to the authenticated tenant; negative cross-tenant access tests pass. |

## Epic B — Product catalogue and produce units

| ID | Priority | Feature | Acceptance criteria |
|---|---|---|---|
| MVP-05 | M | Product create/edit/deactivate | Manager can maintain required catalogue fields; inactive products cannot be added to new sales. |
| MVP-06 | M | Barcode/SKU search | Scanning an exact active barcode/SKU adds only that product; unknown or ambiguous codes never add a fallback result and produce a clear recoverable message. Typed name search requires explicit result selection. |
| MVP-07 | M | Unit and conversion rules | Products have explicit stock and selling units; invalid or missing conversions are rejected, not guessed. |
| MVP-08 | M | Price and tax configuration | Sale uses approved effective product price and tax category; completed line stores calculation snapshots. |
| MVP-09 | M* | Variable-weight handling | If the pilot sells by weight, cashier can enter weight at agreed precision and totals/stock movements use the approved conversion; scale integration is included only for tested hardware. Otherwise, weight entry is excluded from the pilot. |

## Epic C — Register and checkout

| ID | Priority | Feature | Acceptance criteria |
|---|---|---|---|
| MVP-10 | M | Open register shift | Cashier records opening amount; shift is associated with tenant, branch, register, and user. |
| MVP-11 | M | Basket and totals | Cashier can add/remove products, edit valid quantities, see line and total amounts, and review before submission. |
| MVP-12 | M | Cash tender | Cash sale stores amount received and change due according to approved currency/rounding rules. |
| MVP-13 | M* | Electronic tender | If required for pilot, one selected provider/terminal is integrated and tested; provider status is recorded. No card credentials are stored by the POS. |
| MVP-14 | M | Durable sale completion | Sale, sale lines, tender, and stock movement are committed consistently; the UI reports success only after commit. |
| MVP-15 | M | Idempotent sale submission | Retrying the same request cannot create a duplicate sale; cashier sees the original result or a clear unresolved state. |
| MVP-16 | M | Receipt | Receipt uses approved business, sale, tax, and tender details; printer failure does not duplicate or reverse a committed sale. |
| MVP-17 | M | Return/refund control | Only permitted users can return/refund eligible completed-sale quantities; each return links to original sale lines, prevents duplicate/excess quantity, records processor/reason/condition/outcome, and applies a per-line stock disposition. Only approved sellable restock increases sellable stock; refund-provider outcome is tracked separately. |
| MVP-18 | M | Close/reconcile shift | Close captures expected totals by tender, counted cash, and variance; refunds and other approved cash movements are included; handling/approval follows the agreed policy. |

## Epic D — Inventory and fresh-produce loss

| ID | Priority | Feature | Acceptance criteria |
|---|---|---|---|
| MVP-19 | M | Receive delivery | Manager posts supplier/product/quantity/unit/cost; accepted delivery creates traceable stock movements. |
| MVP-20 | M | Stock count adjustment | Manager records counted stock, reviews difference, and posts a reasoned adjustment with audit history. |
| MVP-21 | M | Waste/spoilage | Manager records product, quantity, unit, reason, and optional batch; report classifies it as waste, not sale. |
| MVP-22 | M | Stock on hand | Staff with permission can see branch product stock based on a consistent ledger/balance policy. |
| MVP-23 | M | Low-stock view | Products below a configured reorder level are listed with branch and current quantity; products without a configured level are not assigned an invented threshold. |
| MVP-24 | S | Best-before/batch tracking | If confirmed in discovery, delivery batch/date can be recorded and approaching expiry identified. |

## Epic E — Reports and operation

| ID | Priority | Feature | Acceptance criteria |
|---|---|---|---|
| MVP-25 | M | Sales and return report | Authorized users filter by period/branch and distinguish sales before returns, return value, net sales, and completed/voided/refunded settlement status. Return value is attributed to the original sale cashier/register; processor remains independently auditable. |
| MVP-26 | M | Stock movement and waste report | User can reconcile movement types, quantity, source, timestamp, and actor; return quantities distinguish sellable restock, quarantine, supplier return, and write-off. |
| MVP-27 | M | Product and cashier performance | Report shows sold/returned/net quantities and sales-before-returns/return/net revenue by product and cashier/register; gross margin appears only when approved cost method/data are available and is labeled clearly. |
| MVP-28 | S | Export | Authorized user can export agreed report data without exposing another tenant's data. |
| MVP-29 | M | Audit history | Sensitive actions—price changes, refunds, adjustments, role changes—are attributable and searchable by authorized users. |
| MVP-30 | M | Operational readiness | Staging deployment, backups, successful restore test, monitoring, support process, staff training, and agreed baseline/target measurements are ready before pilot. |

## Epic F — Pilot setup and transaction integrity

| ID | Priority | Feature | Acceptance criteria |
|---|---|---|---|
| MVP-31 | M | Guided catalogue and opening-stock readiness | The Settings setup checklist guides authorized staff to review/load the approved catalogue, validate opening-stock entries, reconcile quantities, and record accountable sign-off. Validation errors are reviewable, setup status is clear, and required items must be complete before the first live shift. |
| MVP-32 | M | Insufficient-stock handling | The server applies the approved stock-availability policy at sale completion; blocked sales or authorized overrides are clear to staff and leave an auditable result without inconsistent stock. |

## Deferred backlog (not MVP commitments)

- Offline sale queue and conflict resolution.
- Self-service SaaS onboarding and automated subscription billing.
- Additional payment providers or multiple payment methods beyond the agreed pilot.
- Accounting integration, payroll, ecommerce, loyalty, promotions, forecasting.
- Multi-country localization, advanced batch traceability, supplier portals, and multi-branch transfers.

## Dependencies and sequencing

MVP-04 tenant scoping must be in place before business APIs/reports are released. MVP-03 business/branch/register configuration and MVP-31 catalogue/opening-stock setup must be validated before the first live shift. MVP-07 unit definitions and MVP-08 price/tax rules must precede reliable checkout. MVP-32 stock-availability policy must be agreed and tested before MVP-14 sale completion. MVP-14 transaction integrity and MVP-15 idempotency precede pilot sales. MVP-19/20/21 movement types precede stock/waste reports. MVP-13 depends on provider and terminal selection. MVP-24 depends on expiry/batch requirements and store process.

## Definition of done for a backlog item

- Acceptance criteria reviewed with product owner/business representative.
- API and UI behavior implemented with server-side validation and authorization.
- Relevant automated tests pass, including failure paths for financial/stock changes.
- User-facing errors and audit behavior are reviewed.
- Documentation and traceability links are updated.
- Product owner accepts the behavior in the test environment.
