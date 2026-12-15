# UniSystems — Project Planning

**Status:** Draft for stakeholder review  
**Product:** Multi-tenant SaaS point-of-sale and retail management platform; Ubuntu is the proposed first pilot customer  
**Planning baseline:** 0.1

## Purpose

This folder is the working source of truth for planning and specifying the UniSystems platform. It is intended for the project manager, business/system analysts, information systems specialists, developers, testers, and business stakeholders. Documents are proposals until the platform sponsor and product owner approve them; Ubuntu-specific workflows are pilot context, not a limit on the platform's target market.

## Document guide

| Document | Primary users | Purpose |
|---|---|---|
| [Project charter](01-project-charter.md) | Sponsor, project manager | Why the project exists, outcomes, boundaries, and governance. |
| [Project management plan](02-project-management-plan.md) | Project manager, delivery team | Work phases, responsibilities, dependencies, communications, and change control. |
| [Business and functional requirements](03-business-and-functional-requirements.md) | Business/system analysts, product owner, testers | Business needs, MVP scope, functional requirements, and acceptance criteria. |
| [Process and use-case analysis](04-process-and-use-case-analysis.md) | Business/system analysts, UX, developers | User roles and proposed end-to-end business workflows. |
| [Solution architecture and data design](05-solution-architecture-and-data-design.md) | Information systems specialists, architects, developers | Proposed technology, system boundaries, data concepts, security, and integrations. |
| [Quality and acceptance plan](06-quality-and-acceptance-plan.md) | Testers, analysts, developers, business approvers | Verification approach and release acceptance gates. |
| [Risks, assumptions, and decisions](07-risks-assumptions-decisions.md) | Project manager, sponsor, technical leads | Risks, unresolved assumptions, and decisions that need an owner. |
| [Deployment and support plan](08-deployment-and-support-plan.md) | Information systems specialists, operations, store managers | Environments, release, backup, monitoring, training, and support. |
| [MVP definition](09-mvp-product-definition.md) | Sponsor, product owner, project manager, analysts | What the first usable release includes, why, and how it will be delivered. |
| [MVP feature backlog](10-mvp-feature-backlog.md) | Product owner, analysts, developers, testers | Prioritized MVP features with observable acceptance criteria. |
| [Proposed source structure](11-mvp-source-structure.md) | Developers, technical/IS lead | Recommended frontend/backend `src` components and ownership boundaries. |
| [Agent and skill catalog](12-agent-and-skill-catalog.md) | Whole delivery team | Project-local Copilot skills, specialist agents, and collaboration sequence. |
| [Store Manager workspace design](13-store-manager-workspace-design.md) | Product owner, store managers, UX, developers, testers | Branch-scoped manager navigation, workflows, permissions, data needs, priorities, and open decisions. |
| [Implementation progress](../progress/README.md) | Whole delivery team | Current preview/API capabilities, deployment notes, known gaps, and dated progress updates. |

## How to use and maintain these documents

1. The business sponsor and product owner confirm the charter, outcomes, MVP boundaries, and open business decisions.
2. Analysts validate workflows and requirements with the people who perform the work. Give each approved requirement a stable ID and link it to design and tests.
3. Information systems specialists review architecture, data protection, integrations, hardware, and operational readiness before implementation.
4. The project manager maintains the schedule, owners, risks, dependencies, and change log. Re-estimate work after discovery and keep decisions in the decision register.
5. Mark approved content with an approver and date. Until then, treat it as a proposal—not a commitment.

## Current planning constraints

The workspace contains a browser-memory demo preview and a separate local API-backed retail workspace. The API-backed implementation supports selected persisted retail workflows, but is not a confirmed pilot or production release; PostgreSQL migration verification, business/payment policies, hosting, backup/restore, monitoring, and other go-live gates remain outstanding. The dated [implementation progress](../progress/2026-12-14-mvp-status.md) is the pre-manager baseline; see the [Store Manager workspace design](13-store-manager-workspace-design.md) and [frontend README](../frontend/README.md) for the current manager-workspace increment and its limits. The delivery team, budget, customer research, tax behavior, return/refund policy, hardware compatibility, hosting/payment vendors, and regulatory details remain unconfirmed.
