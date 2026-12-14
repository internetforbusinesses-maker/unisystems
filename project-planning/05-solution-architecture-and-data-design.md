# Solution Architecture and Data Design

**Status:** Proposed baseline — technical review required  
**Version:** 0.1

## 1. Architecture principles

- Protect tenant and branch boundaries on the server, not only in the UI.
- Treat sales and stock movements as auditable business records.
- Prefer database transactions and explicit business rules over client-side calculations as the source of truth.
- Start with a modular monolith; introduce additional services only for a demonstrated operational or scaling need.
- Minimise sensitive data, use managed services where practical, and make deployment/recovery repeatable.
- Keep external payment and hardware integrations behind interfaces so providers can be changed without rewriting sale rules.

## 2. Proposed logical architecture

```text
Browser/PWA (React, TypeScript, HTML, CSS)
        | HTTPS / versioned API
Java backend (Spring Boot)
  - Identity and access
  - Tenant/business and branches
  - Product catalogue and pricing
  - Sales, tenders, refunds, register shifts
  - Inventory, receiving, waste, stock counts
  - Reporting and SaaS administration
        | transactions / migrations
PostgreSQL

Optional external systems: identity provider, payment provider, email/SMS,
receipt hardware, monitoring, and managed backups.
```

The diagram is logical, not a vendor or deployment commitment. Confirm provider, region, network, hardware, and integration capabilities before implementation.

## 3. Technology rationale

- **React + TypeScript:** reusable responsive browser interface and compile-time checks. HTML supplies semantic structure; CSS supplies layout and presentation.
- **Java + Spring Boot:** typed backend with established web, validation, security, and database patterns.
- **PostgreSQL:** relational constraints and transactions fit related sale, tender, and stock data.
- **Managed cloud hosting:** reduces server/database administration; select a provider and region after residency, cost, support, and availability requirements are known.
- **Identity provider:** use standards-based authentication rather than storing credentials unnecessarily.
- **Payment provider adapter:** keep card data and payment authorization with a compliant provider; store only permitted references and statuses.

## 4. Data concepts and integrity

| Entity | Purpose / key considerations |
|---|---|
| Tenant | Subscribing business; root scope for business-owned data. |
| Branch / Register | Store location and checkout point; scoped to tenant. |
| User / Role / Assignment | Identity, permissions, and branch/business access. |
| Product / Barcode / Unit | Catalogue, sell unit, stock unit, explicit conversion, and active status. |
| Price / TaxCategory | Effective-dated or otherwise traceable configuration; local validation required. |
| Supplier / Delivery / DeliveryLine | Source of received quantity and cost. |
| Sale / SaleLine / Tender | Transaction facts, quantity/unit, price snapshot, tax calculation, and payment reference/status. |
| Refund / Void | Reversal linked to original transaction with actor and reason. |
| StockMovement | Append-only quantity change with type, source, branch, product, unit, actor, and timestamp. |
| Batch | Optional lot and best-before data for expiry tracking. |
| RegisterShift | Opening/closing values, tender totals, and variance. |
| AuditEvent | Security-sensitive or high-impact action history. |
| Subscription | SaaS plan/status; separate from retail payment records. |

Represent money with decimal-safe types and an explicit currency. Define quantity precision per unit. Store price/cost/tax snapshots on completed sale lines so historical reports do not silently change when a product is edited. Enforce database foreign keys and uniqueness constraints where appropriate.

## 5. Tenant isolation and authorization

Every tenant-owned row must have a tenant key; branch-owned rows also need a branch key. Resolve tenant access from authenticated membership on the server. Reject mismatched tenant/branch identifiers even if supplied in a valid URL or request body. Ensure background jobs and report queries apply the same scope. Test direct object references, exports, search, and reporting—not just normal UI navigation.

For an initial deployment, a shared database with tenant keys may be economical, but isolation must be deliberate and tested. Reassess schema-per-tenant or database-per-tenant only when regulatory, contractual, or operational requirements justify the added cost.

## 6. Security and privacy controls

- TLS for network connections; managed encryption at rest and protected secrets.
- Least-privilege roles, session controls, secure password/identity handling, and MFA for privileged roles where supported.
- Server-side validation, parameterised database access, rate limiting where appropriate, and safe error responses.
- Audit changes to permissions, prices, refunds, discounts, stock adjustments, and administrative access.
- Do not store card numbers, security codes, or payment credentials.
- Define retention, customer-data minimisation, access requests, deletion/export, and incident handling for the applicable jurisdiction.

## 7. Offline and integration decisions

Offline checkout is not assumed for MVP. If approved, use a durable local queue, unique operation IDs, idempotent server processing, explicit conflict policy, and a visible sync state. Determine what data is cached, how devices are protected, and which tenders are allowed offline. Do not promise offline payment authorization without provider support.

Confirm required scanners, scales, printers, cash drawers, and terminals. Prefer documented browser/device interfaces or provider-supported SDKs. Prototype hardware early, since compatibility can change the frontend, deployment, and support design.

## 8. Architecture review checklist

- Tenant and branch threat model reviewed.
- Sale, tender, and stock transaction boundaries documented.
- Unit conversion and quantity precision agreed.
- Historical price/cost/tax reporting semantics agreed.
- Payment-provider data flow reviewed.
- Data location, retention, backup, RPO/RTO, and availability targets agreed.
- Expected users, branches, catalog size, and peak transaction load estimated.
- Hosting and support costs assessed before vendor commitment.
