# Project Charter

**Status:** Draft — approval required  
**Version:** 0.1  
**Product name:** UniSystems

## 1. Project purpose

Plan and deliver UniSystems, a secure, reliable multi-tenant SaaS point-of-sale and retail management platform for independent retailers and growing businesses. The platform should improve checkout, stock control, and management reporting through configurable business workflows. Ubuntu, a fresh-produce retailer, is the proposed first pilot tenant used to validate the product—not the product's only customer or brand.

## 2. Business problem

Fresh produce may be purchased, sold by item or weight, counted, spoiled, or adjusted. When those events are recorded in disconnected tills, spreadsheets, or paper processes, management cannot reliably reconcile stock or understand product-level performance. Price and purchase-cost changes also make it difficult to interpret sales totals as profit.

The proposed platform connects sales, stock movements, deliveries, configurable loss/adjustment records, and reports. Fresh-produce needs such as weight-based sales and spoilage are validated in the Ubuntu pilot and should be represented as configurable capabilities. The platform is intended to improve operational visibility; it is not assumed to replace a full accounting or payroll system.

## 3. Objectives and measurable outcomes

Set baselines during discovery, then agree target values with the sponsor. Candidate measures:

- Reduce median checkout completion time.
- Reduce unexplained stock variance and unrecorded waste.
- Improve the percentage of products with current purchase-cost and stock data.
- Reduce time spent on shift close and routine sales reporting.
- Provide trustworthy sales, stock, and estimated gross-margin reports by product and period.
- Meet agreed availability, recovery, and support objectives.

Do not set numerical targets until current performance and the pilot scope are measured.

## 4. Initial scope

### In scope for MVP

- One pilot tenant (proposed: Ubuntu), with tenant isolation and branch-ready design established for future retailers.
- Staff sign-in and role-based permissions.
- Product catalogue, barcode/SKU, unit of measure, price, configurable tax category, and optional cost.
- Checkout, sale lines, supported tenders, receipts, and controlled void/refund workflows.
- Stock movement records for sales, receiving, counts, waste, and authorised adjustments.
- Register shifts and cash-up records.
- Core sales, stock, waste, and product-performance reports.
- SaaS-ready tenant boundaries and operational foundations.

### Out of scope unless explicitly approved

- Full accounting, payroll, supplier payment, or tax filing.
- Ecommerce, delivery dispatch, loyalty, advanced promotions, and forecasting.
- Unconfirmed hardware or payment-terminal integrations.
- Offline card authorisation.
- Multi-country tax localization beyond configured and validated requirements.

Offline sales are an open product decision. The MVP recommendation is to first deliver a reliable online checkout, then add offline capability only after outage requirements, payment limitations, and conflict rules are agreed.

## 5. Key deliverables

- Approved requirements and process models.
- Reviewed architecture, data model, security approach, and interface prototypes.
- Working MVP with automated tests and deployment documentation.
- Pilot results, training material, support procedures, and launch approval.

## 6. Constraints and assumptions

- React is the proposed user-interface framework; Java with Spring Boot is the proposed backend. HTML and CSS are used in the web interface. PostgreSQL is the proposed relational database.
- No delivery budget, team capacity, deadline, hosting vendor, payment provider, target currency, tax rules, branch count, or supported hardware has yet been confirmed.
- Business owners and store staff will be available to validate workflows and pilot the product.
- Tax, privacy, payment, and record-retention requirements must be confirmed for the actual operating jurisdiction.

## 7. Governance and approval

The sponsor owns business outcomes and scope approval. The product owner prioritises requirements and accepts delivered functionality. The project manager coordinates scope, schedule, dependencies, and reporting. Technical and operational leads approve architecture and production readiness. Business approvers sign off the charter, MVP, pilot, and go-live.

| Approval | Name | Date | Status |
|---|---|---|---|
| Business sponsor | To be assigned | — | Pending |
| Product owner | To be assigned | — | Pending |
| Project manager | To be assigned | — | Pending |
| Technical/IS lead | To be assigned | — | Pending |
