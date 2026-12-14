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
| D-13 | Pilot data setup | Approve catalogue/opening-stock load method, validation, reconciliation, and sign-off owner before live sales. | Product owner / manager | Pending |
| D-14 | Pilot success targets | Observe the baseline, then approve measurable targets for checkout, stock accuracy, waste, shift close, and user task success. | Sponsor / product owner | Pending |

## 4. Decision recording

For each decision, record date, participants, chosen option, rationale, consequences, and documents/requirements affected. Update the linked plan, requirements, architecture, and tests. Do not silently convert assumptions into approved requirements.
