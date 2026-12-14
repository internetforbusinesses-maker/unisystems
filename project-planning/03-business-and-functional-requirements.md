# Business and Functional Requirements

**Status:** Draft — validate core platform needs with Ubuntu pilot staff and target retailers  
**Version:** 0.1

## 1. Business requirements

| ID | Requirement | Priority | Measure/evidence |
|---|---|---|---|
| BR-01 | Record sales and associated stock changes consistently. | Must | Completed sale has a traceable sale record and stock movement. |
| BR-02 | Track deliveries, counts, waste, and authorised stock adjustments. | Must | Stock movement history identifies quantity, time, actor, and reason/source. |
| BR-03 | Report sales and stock performance by product and date range. | Must | Owner can run and export agreed core reports. |
| BR-04 | Support produce sold using configured units such as each, pack, and weight. | Must | Approved unit and conversion examples calculate correctly. |
| BR-05 | Improve accountability for register and stock actions. | Must | Sensitive actions are permission-controlled and auditable. |
| BR-06 | Support multiple branches and future SaaS customers without cross-business data exposure. | Should for initial single-business deployment; Must before external tenants | Branch and tenant isolation tests pass. |

## 2. Functional requirements

### Identity and business setup

- **FR-01:** An authorised administrator can create and configure a business, its branches, and registers.
- **FR-02:** An administrator can invite, disable, and assign staff roles.
- **FR-03:** The system enforces role permissions on the server for every protected operation.
- **FR-04:** Business settings include timezone, currency, receipt details, and configurable tax categories, subject to jurisdictional validation.
- **FR-04a:** A role-gated Business & Store Setup workflow in Settings guides authorised staff through the required business, branch, register, approved receipt/tax/currency, catalogue, and opening-stock steps. It reports validation errors and readiness, supports attributable opening-stock reconciliation/sign-off, and blocks the first live shift only while required pilot setup items remain incomplete.

### Product catalogue

- **FR-05:** An authorised user can create, edit, deactivate, and search products.
- **FR-06:** A product can have SKU/barcode, name, category, selling unit, price, optional cost, tax category, and reorder threshold.
- **FR-07:** Products may use configured units and explicit conversions; the system must not silently equate incompatible units.
- **FR-08:** Product price and cost changes preserve enough history to explain historical sales and reports.

### Sales and register

- **FR-09:** A cashier can scan or search for a product, enter eligible quantity/weight, and review the total before completion.
- **FR-10:** The system calculates line totals, discounts, tax, and rounding according to approved rules.
- **FR-11:** The system records supported tenders, completes a sale, and provides a receipt.
- **FR-12:** Voids, refunds, and discounts are restricted by configured permissions and include an actor and reason where required.
- **FR-12a:** A return references the original sale and line, prevents returning more than the remaining quantity, records reason and condition, and records the intended refund, store-credit, or exchange outcome separately from each item's stock disposition.
- **FR-13:** Register shifts record opening amount, expected tender totals, counted close amounts, and variances.
- **FR-14:** Duplicate submissions or retries must not create duplicate completed sales.

### Inventory and procurement

- **FR-15:** A manager can record supplier deliveries with product, quantity, unit, cost, date, and optional batch/best-before details.
- **FR-16:** The system records stock movements for sales, receipts, returns, counts, waste, and adjustments with source and reason.
- **FR-17:** A manager can perform a stock count and review the difference before posting an adjustment.
- **FR-18:** A manager can record waste/spoilage separately from sales.
- **FR-19:** The system can show on-hand stock and alert when it falls below a configured threshold.
- **FR-20:** For expiry-tracked products, the system can identify batches approaching or past the configured date.

### Reporting and SaaS administration

- **FR-21:** Authorised users can view sales, refunds, discounts, stock movements, waste, and stock on hand by agreed filters.
- **FR-21a:** Sales performance distinguishes sales before returns, return value, and net sales; return value is attributed to the cashier/register on the original sale while the return processor is retained separately for audit.
- **FR-22:** Product performance reporting distinguishes revenue from cost and estimated gross profit, and discloses the configured costing method.
- **FR-23:** Reports can be exported in an agreed format.
- **FR-24:** SaaS administration can manage subscription status and plan limits without changing retail transaction history.

## 3. Initial acceptance criteria examples

- A completed sale updates the correct branch's stock and appears once in sales reporting.
- If sale persistence fails, the system does not display a success receipt or leave a partial stock change.
- A cashier without refund permission cannot issue a refund, even by calling the API directly.
- A return against a sale reduces its remaining returnable quantity and records the computed value; only a sellable-restock disposition increases available stock.
- A return report records stock disposition and processor; cashier performance reports the return against the original sale cashier/register without losing processor identity.
- A posted waste event reduces stock and appears as waste—not as a sale—in the movement history and reports.
- A product configured in kilograms rejects an incompatible unit unless an explicit valid conversion exists.
- A user from tenant A cannot retrieve tenant B's product, sale, report, or stock data by changing an identifier.

## 4. Non-functional requirements to agree

The following are requirements to define with stakeholders, not yet approved targets:

- **Performance:** acceptable checkout response time under expected store load.
- **Availability:** service hours and monthly availability target.
- **Recovery:** maximum acceptable data loss (RPO) and restoration time (RTO).
- **Scale:** expected tenants, branches, registers, products, and transactions.
- **Usability/accessibility:** supported screen sizes, languages, and accessibility expectations.
- **Security/privacy:** applicable laws, data location, retention, access logging, and incident obligations.
- **Compatibility:** browsers, operating systems, barcode scanners, weighing scales, and receipt printers.

## 5. Requirement traceability

Maintain a traceability sheet or issue links connecting `BR/FR ID → user story → design/API/data element → test case → release`. No Must requirement should be marked complete without a passing acceptance test and product-owner sign-off.
