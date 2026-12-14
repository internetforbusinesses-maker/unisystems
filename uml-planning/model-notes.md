# System Model Notes

**Status:** Draft supporting the UML diagrams  
**Version:** 0.1

## 1. System boundary and user groups

UniSystems serves multiple retail businesses (tenants), their branches, registers, and staff. Ubuntu is the proposed first pilot tenant and represents fresh-produce workflows; it is not the platform's only target business. Cashiers perform sales and shift tasks. Managers control products and stock operations. Owners configure business access and review reports. SaaS operations staff maintain the service and subscription status; their access to customer data must be limited, justified, and audited.

External identity, payment, notification, and hardware systems are optional integrations until selected and tested. The POS remains responsible for retail records and business authorization; a payment provider remains responsible for its payment authorization and sensitive card data.

Tenant roles and UniSystems platform roles are separate authority domains. The proposed Owner, Tenant Admin, Manager, Cashier, platform operations, and support model is documented in `../platform-administration/`. Those roles and support workflows are target design, not proof of implementation.

## 2. Proposed domain objects

- **Tenant:** subscribing retailer and root scope for its records.
- **Branch / Register:** store and point of checkout within a tenant.
- **User / Membership:** identity and tenant role; branch access may need a separate assignment model.
- **TenantRoleAssignment / BranchGrant:** proposed explicit permission and branch/register scope linked to a tenant membership; see `uml-venn-flowcharts/02-access-domain-objects.puml`.
- **PlatformMembership / PlatformRoleAssignment:** separate service-operations authority; never implied by a tenant role.
- **SupportAccessGrant:** absent by default; if approved, binds named support access to one tenant, case, permission subset, approval, and expiry.
- **Product / Unit / Price:** catalogue and explicit selling/stock unit rules; price and tax facts used on a completed sale are snapshotted.
- **Sale / SaleLine / Tender:** immutable completed transaction facts and tender outcomes.
- **Refund / Void:** linked reversals, with permission, actor, reason, and audit history.
- **StockMovement:** signed quantity change in an explicit unit, with source, branch, actor, and timestamp.
- **Delivery / DeliveryLine / Supplier:** source records for received goods and cost.
- **Batch:** optional lot and best-before information for expiry-aware stock rotation.
- **RegisterShift:** opening, sales/tenders, close count, variance, and approval.
- **AuditEvent:** trace of selected security-sensitive and financial/stock-impacting actions.
- **Subscription:** SaaS plan and status, separated from retail tender processing.

These are logical concepts, not final database tables. Analysts and the data specialist should confirm attributes, relationships, lifecycle, retention, and reporting semantics.

### Business and pre-opening setup

Implement Business & Store Setup as a guided workflow/section within Settings rather than requiring a new top-level page. It should configure the tenant's business profile, branches and registers, then expose only approved timezone, currency, receipt and tax settings. It should guide catalogue validation and opening-stock loading/reconciliation using the existing product and stock records rather than maintaining duplicate values. Show validation errors and completion state, capture accountable sign-off, and prevent the first live shift only while required pilot setup items are incomplete. Owner/Tenant Admin setup permissions and manager opening-stock tasks remain subject to the approved role policy.

## 3. Data and transaction rules

1. A completed sale and its stock movements must commit atomically or not at all.
2. Retries must be idempotent. A tenant-scoped unique operation key is recommended for sale submission.
3. Posted sales and stock movements are historical facts. Correct errors through linked reversal or adjustment records.
4. Sale lines keep quantity, unit, price, tax, currency, and calculated amount snapshots to preserve historical meaning.
5. Quantity precision and conversion rules depend on the product unit. A conversion must be explicit and valid.
6. Store monetary values with exact decimal handling and an explicit ISO currency. Confirm rounding and tax calculation with a qualified local specialist.
7. Tenant and branch scope must be validated on all API, report, export, background-job, and support paths.
8. Decide whether on-hand quantity is calculated from a movement ledger or maintained as a transactional balance with reconciliation. Do not allow the two representations to drift silently.

## 4. Stock lifecycle and produce handling

Stock changes can arise from a supplier delivery, sale, return, transfer, count adjustment, damage, or spoilage. Keep movement types distinct so reports can separate revenue-generating sales from operational loss. For variable-weight products, capture measured quantity and unit precision; test scale/barcode integration using actual devices. Optional batch and best-before data enables first-expiring-first-out guidance but requires a process for recording and selecting batches.

Stock valuation, cost-of-goods-sold calculation, returns disposition, negative-stock policy, and tax behavior remain business decisions. The POS should label estimates and calculation methods clearly and should not present revenue as profit.

## 5. Security and tenant isolation

Resolve tenant membership from the authenticated identity. Do not trust a tenant ID in a browser request as proof of access. Apply authorization in the application/service layer and constrain database reads and writes to the authenticated tenant and permitted branch. Consider composite tenant-aware foreign keys and database row-level controls where appropriate, but these do not replace application authorization.

Test direct identifiers, search, report filters, exports, refunds, background jobs, and SaaS administration for cross-tenant access. Define support access and audit it. Keep secrets out of source control and logs; do not store payment card security data.

Platform lifecycle permissions do not grant access to tenant business records. Support access is default-deny and, if approved, must use an audited, tenant-bound, expiring application grant. See `uml-venn-flowcharts/03-platform-role-boundary.puml`, `uml-venn-flowcharts/04-authorization-request-flow.puml`, and `../platform-administration/`.

## 6. Operations and service lifecycle

The production service requires named owners for releases, monitoring, incidents, backups, restore tests, access reviews, and customer support. Separate development, staging, and production data/credentials. Define availability targets, RPO/RTO, support hours, data residency, retention, and incident notification obligations before launch.

Every release should have a versioned artifact, automated checks, reviewed database migrations, staging verification, approval, production health checks, and recovery instructions. A backup is not proven until it has been restored and validated in an isolated environment. Monitor API errors, transaction failures, database health, backup status, and (if introduced) synchronization queues.

## 7. Items requiring stakeholder confirmation

- Tenant scope for the first release and expected future customers/branches.
- Currency, tax, receipt, retention, and privacy requirements by jurisdiction.
- Unit list, scale handling, conversions, rounding, stock valuation, and margin semantics.
- Payment provider, permitted tenders, and treatment of unknown authorization results.
- Required devices and supported models.
- Whether offline checkout is in scope, allowed tender types, and inventory conflict policy.
- Hosting region/provider, expected load, availability, RPO/RTO, and operations ownership.
- Subscription lifecycle, data export, cancellation, and support commitments.

Update the requirements in `../project-planning/03-business-and-functional-requirements.md` and the risk/decision register in `../project-planning/07-risks-assumptions-decisions.md` when these are resolved; then revise affected diagrams.
