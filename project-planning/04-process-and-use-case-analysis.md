# Process and Use-Case Analysis

**Status:** Proposed target workflows — validate in store  
**Version:** 0.1

## 1. Actors

- **Cashier:** runs checkout and register actions permitted by role.
- **Manager:** oversees branch operations, stock, adjustments, and shift review.
- **Owner/administrator:** configures business, staff, permissions, and reporting.
- **Supplier:** provides goods and delivery information; not necessarily a system user in MVP.
- **Payment provider:** authorises or reports supported electronic payments through an approved integration.
- **SaaS operator:** manages service health and subscription administration; access to customer data must be limited, authorised, and audited.

The detailed branch-scoped manager information architecture, financial-summary boundary, data needs, and release priorities are in [Store Manager Workspace Design](13-store-manager-workspace-design.md).

## 2. Use cases

| ID | Use case | Primary actor | Outcome |
|---|---|---|---|
| UC-01 | Sign in and select branch/register | Cashier, manager | User has access only to assigned business functions. |
| UC-02 | Open register shift | Cashier | Opening cash and user are recorded. |
| UC-03 | Complete sale | Cashier | Sale, tender, receipt, and stock movements are recorded consistently. |
| UC-04 | Refund or void sale | Authorised cashier/manager | Reversal is linked to original sale and audited. |
| UC-05 | Receive supplier delivery | Manager | Accepted quantity and cost increase stock with traceable source. |
| UC-06 | Record count, waste, or adjustment | Manager | Stock change is posted with reason and actor. |
| UC-07 | Close and reconcile shift | Cashier/manager | Expected and counted tender totals and variance are recorded. |
| UC-08 | Review reports | Owner/manager | User sees permitted, filtered business and branch metrics. |
| UC-09 | Manage products and prices | Manager/administrator | Catalogue changes are permissioned and history is preserved. |
| UC-10 | Monitor active shifts and cash-up | Manager | Manager sees assigned-branch shift status and reviews variances under approved policy. |
| UC-11 | Create/review supplier orders and receive goods | Manager | Durable branch-scoped order and partial receipt quantities remain traceable; posting a receipt updates stock, delivery, and order state atomically. Supplier transmission/payment are not included. |
| UC-12 | Review cashier activity and store performance | Manager | Branch-scoped, attributed activity and approved metrics support operations without unnecessary staff surveillance. |
| UC-13 | Review store financial summary | Manager | Sales, returns, net sales, tenders, cash-up, and approved cost metrics reconcile to source records; this is not full accounting. |
| UC-14 | Set/review branch goals | Manager/owner | Approved target definitions, ownership, periods, and history are visible; proposed for a later increment. |
| UC-15 | Review demand forecast | Manager | Forecasts show method, inputs, horizon, and uncertainty; deferred until reliable data and validation exist. |

## 3. Target workflow: checkout

1. Cashier signs in and opens the correct branch/register shift.
2. Cashier scans a barcode or searches by SKU/name.
3. Cashier enters the quantity or weight supported by the product's unit configuration.
4. POS validates price, tax category, permissions, and availability rules; cashier reviews the basket.
5. Cashier selects an enabled tender. Integrated payment authorization, if in scope, is handled by the provider.
6. Backend validates the request and records sale, lines, tender reference/status, and stock movement atomically.
7. POS confirms success only after durable completion and offers the configured receipt.
8. A retry uses the same idempotency key and returns the original result rather than creating a second sale.

**Exception paths:** product not found; invalid unit/quantity; price changed; insufficient/unknown stock; payment declined or pending; network failure; duplicate request; receipt printer unavailable. The UI must show a clear outcome and avoid claiming a sale succeeded when it did not.

## 4. Target workflow: delivery, count, and waste

### Delivery

1. Manager chooses supplier and branch and enters delivery reference/date.
2. Manager adds products, received quantities, units, costs, and optional batch/expiry data.
3. System validates conversions and permissions and presents a review.
4. On posting, delivery and stock movements are saved together; a correction is made by a traceable reversal/adjustment, not by erasing the posted movement.

### Stock count

1. Manager starts a count for a defined branch and scope.
2. Counted quantity is entered in the correct stock unit.
3. System shows the difference between expected and counted values.
4. Authorised manager reviews and posts the adjustment with a reason; the audit event links the count and adjustment.

### Waste/spoilage

1. Manager selects product and quantity, and optionally batch/expiry.
2. Manager chooses a reason such as spoilage, damage, or quality rejection.
3. System posts a stock movement and reports waste separately from sales.

## 5. Business rules to validate

- What is the approved unit, precision, and rounding for weighed produce?
- Can a sale be completed when recorded stock is insufficient? If yes, what permission and warning apply?
- How are returns restocked, quarantined, or marked as waste?
- Which cost method determines estimated cost of goods sold and gross margin?
- How are discounts approved, and which actions require a reason?
- Can a shift be closed with a tender variance, and who approves it?
- How are expiry batches selected for sale and how are exceptions handled?
- Which receipt and tax fields are legally required?

## 6. Process artefacts to create during discovery

For each workflow, capture current-state steps, actors, systems/forms, wait times, failure points, and control checks. Then create a target-state swimlane diagram, business rules, exception paths, and acceptance criteria. Obtain sign-off from the staff who perform the process and the business owner accountable for it.
