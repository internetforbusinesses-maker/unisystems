# Project Management Plan

**Status:** Draft — baseline after discovery  
**Version:** 0.1

## 1. Delivery approach

Use short, reviewable increments. Each increment should produce a demonstrable end-to-end capability, include tests and documentation, and receive feedback from business users. Do not treat the phase sequence below as a fixed calendar: estimate duration after team capacity, procurement, and requirements are known.

## 2. Work breakdown and exit criteria

| Phase | Main work | Exit criteria |
|---|---|---|
| 0. Initiate | Confirm sponsor, product owner, users, constraints, repository, and decision owners. | Charter reviewed; stakeholders and decision process identified. |
| 1. Discover | Observe current checkout, deliveries, counts, waste, returns, and cash-up; document pain points and baseline measures. | Current-state workflows and MVP priorities validated by business users. |
| 2. Specify and design | Approve requirements, acceptance criteria, UX prototypes, data concepts, security, integrations, and hardware assumptions. | MVP backlog is testable; architecture and high-impact open decisions reviewed. |
| 3. Foundation | Build application skeleton, authentication, tenant context, database migrations, CI checks, environments, and logging. | Deployed to test environment; foundational security and smoke tests pass. |
| 4. MVP increments | Deliver catalogue, checkout, stock movements, receiving/waste, reports, shifts, and approved integrations. | Each increment meets its acceptance criteria; no unresolved critical defects. |
| 5. Pilot | Train pilot users, run realistic transactions, monitor usability and operational issues, and measure outcomes. | Business owner accepts pilot results or approves a bounded remediation plan. |
| 6. Launch and transition | Final readiness review, data setup, support and recovery procedures, release, and post-launch monitoring. | Go-live approval; named operational owner; backup and support process demonstrated. |

## 3. Dependencies and sequencing

- Confirm product units, stock valuation, tax, receipts, and payment methods before finalising sale and reporting rules.
- Validate scales, scanners, printers, and payment terminals before promising hardware support.
- Tenant and role design must precede business data APIs and reports.
- Core sale and stock transactions must precede margin and inventory reporting.
- Offline mode, if approved, depends on explicit payment rules, local data policy, idempotency, and conflict resolution.
- Production launch depends on security review, tested backups/restores, support ownership, and pilot acceptance.

## 4. Roles and responsibilities (RACI)

**R** = responsible for doing the work; **A** = accountable/approves; **C** = consulted; **I** = informed. Assign named people during initiation.

| Activity | Sponsor | Product owner | Project manager | Analyst | IS/technical lead | Test/business users |
|---|---|---|---|---|---|---|
| Business outcomes and charter | A | C | R | C | C | I |
| Requirements and prioritisation | C | A | C | R | C | C |
| Schedule, risks, and status | I | C | A/R | C | C | I |
| Architecture and operations | I | C | C | C | A/R | I |
| Testing and acceptance | I | A | C | R | R | R |
| Pilot and go-live approval | A | R | C | C | C | R |

## 5. Backlog and change control

Prioritise with **Must / Should / Could / Won't for this release**. Every requirement must have an ID, rationale, acceptance criteria, priority, owner, and trace to relevant process, design, or test.

For a scope change, record the request, business value, affected requirements, effort/risks, and impact on cost, timeline, security, and operations. The product owner recommends priority; sponsor approves changes that affect scope, budget, or target release. Keep an audit of decisions and update affected documents and tests.

## 6. Communication and reporting

Agree cadence after team assignment. Recommended minimum: short delivery-team check-ins, a weekly status/risk review, and a regular business demonstration. Share a written status with completed work, next work, decisions needed, risks/issues, and schedule or scope changes. Escalate a blocker promptly to its decision owner.

## 7. Estimation and tracking

Estimate discovery, build, verification, deployment, and training—not coding alone. Track work as backlog items with acceptance criteria and an explicit owner. Re-estimate after discovery and after the first delivery increment; report forecast ranges until scope and capacity are stable. Do not publish a committed launch date before dependencies and team capacity are confirmed.
