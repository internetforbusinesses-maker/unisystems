# UniSystems Agent and Skill Catalog

**Status:** Project guidance  
**Version:** 0.1

## Purpose

UniSystems uses repository-local Copilot skills and custom agent profiles to provide consistent, domain-aware help across product discovery, implementation, testing, security, and operations. These files are reusable guidance—not autonomous services or replacements for human approvals.

## Where they live

- Skills: `.github/skills/<skill-name>/SKILL.md`
- Custom agents: `.github/agents/<agent-name>.agent.md`

Start Copilot CLI from the project root so it discovers the repository agent profiles and skills. Skills are instruction packs that load when relevant; agent profiles define named roles and their tool boundaries.

## Skill catalog

| Skill | Use for |
|---|---|
| `unisystems-product-management` | Product scope, roadmap, prioritization, outcomes, and decisions. |
| `retail-systems-analysis` | Retail workflows, requirements, rules, acceptance criteria, traceability. |
| `unisystems-saas-architecture` | Modules, APIs, tenancy, integrations, and cross-cutting design. |
| `pos-experience-design` | Cashier/manager workflows, devices, accessibility, error states. |
| `react-typescript-frontend` | React/TypeScript UI, API state, frontend tests. |
| `java-springboot-backend` | Spring API, domain services, authorization, transactions. |
| `postgresql-data-engineering` | Schema, migrations, tenant constraints, stock/financial records. |
| `payment-integrations` | Retail tenders, provider callbacks, refunds, reconciliation. |
| `quality-engineering` | Unit through operational tests and release acceptance. |
| `application-security-privacy` | Tenant access, identity, sensitive data, audit, privacy. |
| `cloud-operations-reliability` | Environments, delivery, monitoring, recovery, support. |
| `saas-lifecycle-and-tenant-operations` | Provisioning, plans, entitlements, export, cancellation, closure. |

## Agent roster and handoffs

| Agent profile | Primary responsibility | Typical handoff |
|---|---|---|
| `unisystems-product-manager` | Outcomes, roadmap, scope, decision ownership. | Approved outcomes and prioritized backlog to analyst. |
| `retail-systems-analyst` | Validated workflows, requirements, acceptance criteria. | Traceable requirements to architect and QA. |
| `unisystems-solution-architect` | System boundaries, module/API/data decisions, UML. | Reviewed architecture and tradeoffs to implementation leads. |
| `unisystems-ux-specialist` | Cashier/manager interaction flows and usability. | Prototypes and interaction criteria to frontend and QA. |
| `unisystems-frontend-engineer` | React/TypeScript application implementation. | Tested UI increments to QA. |
| `unisystems-backend-engineer` | Java API and retail domain implementation. | Transaction-safe service increments to QA/security. |
| `unisystems-saas-platform-engineer` | Tenant lifecycle, plans, provisioning, customer administration. | Approved lifecycle behavior to backend/data/operations. |
| `unisystems-database-engineer` | PostgreSQL schema, migrations, integrity, query performance. | Reviewed data changes to backend and QA. |
| `unisystems-payment-specialist` | Provider integration and financial-state reconciliation. | Sandbox-verified flow to backend, security, and product owner. |
| `unisystems-qa-engineer` | Test design, automation, acceptance evidence, release gates. | Evidence and defect status to product owner/release approver. |
| `unisystems-security-reviewer` | Read-only security assessment and findings. | Evidence-backed findings to engineering owners. |
| `unisystems-platform-operations` | CI/CD, environments, monitoring, backup, incidents. | Operational-readiness evidence to release approver. |

## Recommended collaboration sequence

1. Product manager confirms the outcome and scope; analyst validates workflow and acceptance rules.
2. Architect and UX specialist resolve high-risk interactions, boundaries, and open decisions.
3. Frontend, backend, SaaS, data, and payment specialists implement bounded, coordinated changes.
4. QA validates requirement traceability and failure cases; security reviews sensitive or tenant-facing changes.
5. Operations verifies deployability, observability, recovery, and support before release approval.

Do not delegate multiple agents to edit the same files concurrently. Give each agent a bounded scope and identify the source-of-truth documents. A human product/business owner must approve business policy; a human release owner must approve production rollout.

## Maintenance

Update skills when architecture, stack, or approved policy changes. Keep them concise and consistent with `project-planning/`, `uml-planning/`, and actual repository conventions. Remove obsolete instructions rather than layering contradictory rules.
