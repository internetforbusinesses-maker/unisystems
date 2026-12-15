# Risks, Assumptions, and Decisions

**Status:** Working register — review weekly during delivery  
**Version:** 0.1

## 1. Risk register

Use likelihood and impact ratings of Low/Medium/High after stakeholders assess them. Assign a named owner during project initiation.

| ID | Risk | Likelihood / impact | Mitigation / response | Owner |
|---|---|---|---|---|
| R-01 | Incorrect tenant scoping exposes one retailer's data to another. | Medium / High | Enforce tenant context server-side; isolate query paths; automated negative tests; security review before pilot. | IS/technical lead |
| R-02 | Ambiguous units, weights, or conversions cause incorrect stock and revenue. | High / High | Observe real product handling; define units/precision; validate representative examples with staff; test conversions. | Business analyst |
| R-03 | Costing and tax assumptions produce misleading margin or tax reports. | Medium / High | Obtain accountant/business approval; version configuration; label estimates; test sample calculations. | Product owner |
| R-04 | Scanner, scale, printer, or terminal is incompatible with the proposed web setup. | Medium / High | Inventory actual hardware and prototype early; restrict supported-device claims to tested models. | IS/technical lead |
| R-05 | Internet outage interrupts checkout or causes duplicate sales on retry. | Medium / High | Confirm outage needs; design idempotency; test failures; make offline capability an explicit scope decision. | Product owner / technical lead |
| R-06 | Staff adoption is low because workflow differs from store practice. | Medium / High | Co-design with cashiers/managers; usability tests; pilot and training; provide feedback channel. | Project manager |
| R-07 | Scope expands into accounting, ecommerce, loyalty, or advanced analytics before MVP is stable. | High / Medium | Enforce charter and change control; prioritise by measured business value. | Sponsor / product owner |
| R-08 | No confirmed team, budget, or capacity makes schedule commitments unreliable. | High / High | Assign delivery roles and constraints; estimate after discovery; rebaseline; use forecast ranges until stable. | Sponsor / project manager |
| R-09 | Backups exist but cannot restore usable data within business needs. | Low / High | Define RPO/RTO; automate and monitor backups; run restoration exercises before launch and periodically. | Operations lead |
| R-10 | Applicable privacy, payment, or record-retention requirements are missed. | Medium / High | Confirm jurisdiction and data flows; obtain appropriate specialist review; minimise sensitive data. | Sponsor / privacy owner |
| R-11 | Opening stock or product data is incomplete or incorrect at go-live. | Medium / High | Validate imports, reconcile opening quantities, assign a business sign-off owner, and block live sales until setup is accepted. | Product owner |
| R-12 | Ambiguous scans or stock-availability rules cause incorrect sales or inventory. | Medium / High | Require exact barcode/SKU match; decide insufficient-stock policy; test unknown scans, concurrency, and any manager override. | Product owner / technical lead |

## 2. Assumptions to validate

- A pilot customer (proposed: Ubuntu) can provide staff for discovery and testing; broader target-retailer validation is still required.
- The requested frontend is React with HTML/CSS and the backend is Java; Spring Boot is a proposed framework.
- A relational database is appropriate; PostgreSQL is proposed, not selected.
- The initial product needs branch-ready design even if the first rollout has one branch.
- Online checkout is the MVP baseline; offline operation remains undecided.
- Currency, tax, payment provider, hardware, hosting region, data retention, and availability targets are unknown.

## 3. Decision register

| ID | Decision needed | Options / recommendation | Decision owner | Due / status |
|---|---|---|---|---|
| D-01 | First customer and deployment scope | Confirm the pilot customer (currently proposed as Ubuntu); design tenant-ready for future retailer tenants. | Sponsor | Pending |
| D-02 | Units and weighing | Confirm each/kg/pack, precision, scale workflow, variable-weight barcode needs. | Product owner | Pending |
| D-03 | Stock valuation and margin | Agree costing method with accountant; show method and assumptions in reports. | Sponsor | Pending |
| D-04 | Country, currency, tax, receipts | Configure only after jurisdiction and accountant validation. | Sponsor | Pending |
| D-05 | Payment methods/provider | Cash and any required card/electronic provider; use provider adapter. | Product owner | Pending |
| D-06 | Offline checkout | Online-first recommended; define outages, allowed tenders, and sync rules before adding offline. | Sponsor | Pending |
| D-07 | Hardware support | Inventory and test scanners, scales, printers, drawers, and terminals. | IS lead | Pending |
| D-08 | Hosting, region, availability | Select after privacy, residency, cost, operations, and RPO/RTO requirements are known. | IS lead / sponsor | Pending |
| D-09 | SaaS subscription plans | Decide pricing, trial, limits, cancellation, data export, and retention. | Sponsor | Pending |
| D-10 | Schedule and budget | Assign team and capacity; estimate after discovery and requirements approval. | Sponsor / PM | Pending |
| D-11 | Insufficient-stock sale policy | Proposed default: block sales exceeding available stock; allow an audited manager override only if the pilot owner approves it. | Product owner | Pending |
| D-12 | Refunds, reversals, and discounts | Define full/partial refund behavior, tender reversal, restocking, reasons/permissions, and whether discounts or price overrides are needed. Proposed default: no manual discount/override without explicit approval. | Product owner | Pending |
| D-13 | Pilot data setup | Approve the Settings-guided catalogue/opening-stock checklist, load method, validation, reconciliation, and sign-off owner before the first live shift. | Product owner / manager | Pending |
| D-14 | Pilot success targets | Observe the baseline, then approve measurable targets for checkout, stock accuracy, waste, shift close, and user task success. | Sponsor / product owner | Pending |
| D-15 | Tenant role semantics and owner governance | Approve distinct Owner, Tenant Admin, Manager, and Cashier permissions; decide multiple-owner policy, ownership transfer/recovery, delegation limits, and last-owner protection. Reconcile existing `ADMIN` accounts before migration; tenant roles never imply platform authority. | Sponsor / product owner / security lead | Pending |
| D-16 | Platform role and support-data access | Approve platform role separation and default-deny support access. Decide approval authorities, emergency/break-glass conditions, tenant notification, access review, and audit retention before any support-data access is built. | Sponsor / security lead / operations lead | Pending |
| D-17 | Authentication and privileged-session policy | Select identity-provider/local-login scope, MFA requirements, session duration/revocation behavior, recovery, invitation, and privileged account controls. Use an established identity standard; do not invent credential cryptography. | Product owner / security lead | Pending |
| D-18 | Network topology and service objectives | Select hosting/network architecture only after region, data residency, expected load, availability, support, RPO/RTO, and operational ownership are agreed. Keep database and secrets private; do not infer a provider from the logical UML. | Sponsor / IS lead / operations lead | Pending |
| D-19 | Manager financial-summary boundary | Working direction: store financial operations from POS records (sales/returns/net sales, tenders, cash-up, and margin only with approved costing), not a full accounting system. Confirm whether expense entry or accounting export is needed; do not imply tax/accounting advice. | Sponsor / product owner | Pending |
| D-20 | Manager targets, goals, and forecasting | Decide target ownership, metric definitions, audience, and baseline. Recommendation: allow branch goals only after core reporting is trusted; defer forecasts until sufficient history, assumptions, and accuracy monitoring are approved. | Sponsor / product owner / store manager | Pending |
| D-21 | Supplier purchase ordering | Durable, branch-scoped purchase orders and partial receipts are included in the current manager-workspace implementation. Orders are internal records only; supplier transmission, payment, and automated replenishment are separate decisions. | Product owner / store manager | Accepted for this implementation (2026-12-15) |

## 4. Decision recording

For each decision, record date, participants, chosen option, rationale, consequences, and documents/requirements affected. Update the linked plan, requirements, architecture, and tests. Do not silently convert assumptions into approved requirements.
