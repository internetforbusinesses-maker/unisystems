# Store Manager Workspace Design

**Status:** Implementation baseline for the current manager workspace; business-policy decisions remain pending  
**Version:** 0.2

## 1. Purpose and scope

Give a Store Manager one branch-scoped workspace to keep the store running: see today's condition, monitor shifts and cash-up, control inventory, record manager-authorized returns, coordinate supplier orders/receiving, review cashier activity, and understand store performance.

The manager is not a tenant owner, platform administrator, accountant, or payment processor. Enforce every action using current server-side tenant, branch, register, role, resource, and state checks. Hiding a navigation item is not authorization.

The requested accounting capability is designed as **store financial operations**, not a general ledger or accounting replacement. Full accounting, payroll, supplier payments, and tax filing remain outside the MVP charter. Revenue is not profit; show gross margin only when a costing method and data have been approved.

## 2. Navigation and page composition

Use a compact manager workspace. Reuse existing pages as sections/tabs rather than multiplying top-level navigation.

| Navigation area | Manager tasks | MVP status / priority |
|---|---|---|
| **Overview** | See selected branch's sales/returns summary, open shifts, configured low-stock exceptions, supplier-order status, and recent return/cashier activity; jump to source workflows. | Implemented against local APIs; broader exceptions and stale-data indicators remain future work. |
| **Shifts** | View open shifts, cashier/register, opening float and server-calculated expected cash-to-date; submit counted cash to close a shift. | Manager branch-scoped listing and close are API-backed. Variance approval policy is not implemented. |
| **Inventory & Purchasing** | View stock/movement history; create durable supplier orders; receive full or partial quantities with actual unit cost; record counts and waste through existing movement workflows. | Orders and partial receipt posting are API-backed; order dispatch, supplier payment, and advanced replenishment are excluded. |
| **Sales & Returns** | Find branch sales, record a return against the original sale, capture reason/condition/disposition, and view settlement status. | Manager/administrator-only recording exists. A separate approval queue, thresholds, and provider settlement remain unimplemented. |
| **Cashier Activity** | Review selected-period sales/return attribution and active shift ownership for assigned branch staff. | Branch-scoped report and shift data are API-backed. Keep it operational, not employee-surveillance telemetry. |
| **Reports & Financial Summary** | Review sales, recorded returns, net sales, and cashier breakdown for a branch-local date range. | Server-calculated reports are API-backed. Tender exports, ledger, tax, and margin reporting are not included. |
| **Targets & Goals** | Review and maintain branch targets within owner-approved measures and limits; compare actuals with target. | Should/post-MVP until metric definitions, target ownership, and baselines are approved. |
| **Forecasts** | Review clearly labeled demand/stock estimates and assumptions. | Deferred until reliable history and forecast validation exist. Forecasts do not place orders or override stock policy. |

Store performance belongs on **Overview** for current exceptions and on **Reports & Financial Summary** for investigation and comparison. Avoid a separate duplicate “Performance” dashboard.

### Overview content

Use the selected branch and its timezone as the default context. The current workspace links its figures to persisted branch records; a visible refresh timestamp and explicit stale-data state remain follow-up work. Current cards:

- active shifts with expected cash-to-date and close/reconcile action;
- sales before returns, settled return value, and net sales for the selected period;
- low-stock products only when a reorder level is configured;
- open/partially received supplier orders;
- recent returns and cashier activity attributed to the original sale.

The current dashboard does not calculate cash variances before close, or surface unconfigured reorder levels as alerts. Targets, gross margin, and forecasts are not active features. Do not invent reorder levels or success targets.

## 3. Core manager workflows

### 3.1 Monitor and close shifts

1. Manager chooses an authorized branch and sees only open shifts in that scope.
2. The list identifies cashier, register, opening time, opening float, and server-calculated expected cash from completed cash tenders and recorded cash refunds.
3. An authorized manager submits the counted cash and optional close note.
4. The server persists the close result, variance, and audit event before the UI shows completion.
5. If close persistence fails, the UI leaves the shift open and surfaces the error.

The current implementation does not have variance approval, force-close, or abandoned-shift handling. Do not silently change tender totals. Who may approve a variance and what happens when a shift is abandoned remain business decisions.

### 3.2 Inventory and supplier ordering/receiving

1. Manager reviews branch on-hand stock, configured reorder levels, open orders, and recent movements.
2. Create an internal order with supplier name, branch, product, stock unit, quantity, and optional expected unit cost. The UI confirms the saved order; it does not transmit it to the supplier.
3. Receive all or part of an order against measured quantities, supplier delivery reference, and actual unit cost.
4. Posting a receipt atomically creates the delivery and stock movement, updates on-hand stock, and advances received quantities/status. Repeated requests use an idempotency key.
5. Existing stock movement workflows record opening stock, counts, and waste with a reason; this increment does not add a separate stock-count approval workflow.

Purchase orders do not execute supplier payment, capture expected delivery dates, or automatically notify suppliers. Supplier integrations/payment and automated replenishment are outside this manager workspace unless separately approved.

### 3.3 Record and review returns

1. Locate the original sale within the manager's branch scope.
2. Select an eligible sale line and quantity; the service validates the remaining returnable quantity and calculates the refund.
3. Select a stock disposition and reason; confirm cash was physically paid before recording a cash refund.
4. The manager-authorized API posts the return, settlement status, stock effect, and audit evidence.

The current implementation has no separate cashier-to-manager approval queue, threshold, return time window, card settlement, or store-credit workflow. Return limits, approval thresholds, and cash-custody controls require owner approval; do not infer them from manager navigation.

### 3.4 Review cashier activity and branch performance

Provide operational, attributable information: shifts worked, sales before returns, return value, net sales, transaction counts, cash-up variances, and actions requiring review. Attribute sales/returns to their original cashier/register as appropriate while separately retaining the return processor and approver. Restrict results to the manager's authorized branch and time period.

Do not expose password/session secrets or collect keystrokes, unrelated browsing, or continuous personal monitoring. Define permitted use and access to staff performance data with the business.

## 4. Store financial summary boundary

The initial manager financial summary may reconcile retail operations from recorded business events:

- sales before returns, returns, and net sales;
- tender totals and provider settlement states, where a provider is integrated;
- expected versus counted cash and shift variance;
- delivery cost data and waste, if recorded;
- estimated gross margin only after the costing method, data quality, and labels are approved.

It does **not** create a chart of accounts, journal entries, accounts payable/receivable, payroll, tax filings, supplier payments, or accounting advice. Expenses and accounting exports/integrations need explicit product-owner approval and separate requirements.

## 5. Data and permission contract

The workspace should read/write canonical records, not maintain a second source of truth in dashboard state.

| Workflow | Canonical records / facts |
|---|---|
| Branch access | Tenant, Branch, Register, active membership, role permission, branch/register grant. |
| Shift and cash-up | RegisterShift, opening amount, tender totals, cash movements/refunds, counted close, variance, actor/approver, lifecycle timestamps. |
| Sales and returns | Sale, immutable SaleLine snapshots, Tender/provider status, Return/ReturnLine, stock disposition, RefundSettlement, idempotency key. |
| Inventory and receiving | Product/unit/conversion, supplier-name snapshot, PurchaseOrder/lines, Delivery/lines, StockMovement, source/reason/actor. |
| Performance and financial summary | Derived from completed sales, linked returns, tender/shift, stock, waste, and approved cost facts; filters stay tenant/branch scoped. |
| Targets (later phase) | BranchTarget with metric definition, period, owner, approval/version, and actual value reference. |
| Forecasts (deferred) | ForecastSnapshot with generated time, horizon, method/version, input provenance, assumptions, and uncertainty. Never treat as a posted stock/order fact. |
| Governance | AuditEvent for privileged and financial/stock-impacting actions; no secrets or unnecessary personal content. |

Target and forecast records are proposed future concepts, not assumed current database tables. Preserve historical values and metric definitions so a changed target or forecast method does not rewrite past reports.

## 6. Priorities and traceability

| Priority | Manager capability | Related planning |
|---|---|---|
| **Must for pilot** | Shift open/close and cash-up; branch inventory receiving/count/waste/low-stock; permissioned returns; sales/return/stock/waste/product reports; attributable audit events. | MVP-10, MVP-18-27, MVP-29, FR-13, FR-15-23, UC-02-09. |
| **Must before live use** | Approved Business & Store Setup and opening-stock reconciliation; PostgreSQL verification, tenant/branch authorization, operational recovery and support readiness. | MVP-03/04/30/31, FR-01/03/04/04a, D-13/17/18. |
| **Current increment** | Durable supplier orders and partial receipts; branch-scoped manager overview, active-shift reconciliation, and filtered sales/return reporting. | D-21 accepted for this implementation; API-backed but not a pilot-readiness claim. |
| **Should, pending pilot validation** | Manager-maintained branch targets/goals and richer cashier activity. | Target definitions/owners and staff-data visibility need approval. |
| **Deferred** | Full accounting, automated forecasting, supplier payment, tax filing, payroll, multi-provider settlement, automated purchase suggestions. | Charter boundary and unresolved decisions; add only with measured need and approved policy. |

Do not set numeric performance targets in the UI or backlog until the pilot baseline is measured and the sponsor approves target values. Targets for store outcomes are distinct from an individual cashier's performance evaluation.

## 7. Remaining decisions

1. Confirm which manager actions are branch-scoped and which require owner approval.
2. Approve shift variance and cash-refund approval/custody rules.
3. Approve return eligibility, approver roles, settlement states, and stock disposition rules.
4. Approve metric definitions and data visibility for cashier activity.
5. Confirm whether branch targets are manager-set, owner-set, or manager-proposed/owner-approved.
6. Defer forecasts until there is sufficient reliable history and a named owner for accuracy monitoring.
7. Confirm what expenses or accounting exports, if any, belong in later scope.

## 8. Success evidence

Validate with managers performing realistic tasks in the pilot environment. Record task success, time to identify and resolve an active-shift variance, stock-count reconciliation, delivery receipt, return handling, and routine report completion. Establish baselines first and agree outcome targets with the sponsor; do not invent numeric thresholds.
