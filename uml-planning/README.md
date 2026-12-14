# UniSystems — UML Planning

**Status:** Proposed model for review; not an implementation specification  
**Version:** 0.1  
**Related planning:** `../project-planning/`

## Purpose

This folder contains editable PlantUML source diagrams and model notes for the UniSystems multi-tenant SaaS retail platform. Ubuntu is the proposed first pilot tenant; the platform is designed for multiple retailers and is not branded for one customer. The material is intended for business/system analysts, project managers, information systems specialists, developers, testers, and operations staff.

The diagrams describe one coherent logical design: a React web application, Java/Spring Boot modular backend, PostgreSQL database, tenant-scoped retail records, and optional external identity/payment services. Validate the business rules and hosting/integration decisions before treating this model as approved.

## Diagram index

| File | UML view | What it explains |
|---|---|---|
| `01-system-context.puml` | System context | People and external systems around UniSystems. |
| `02-use-cases.puml` | Use case | Main functions by business role. |
| `03-component-architecture.puml` | Component | Frontend, backend modules, database, and integrations. |
| `04-checkout-activity.puml` | Activity | Cashier checkout path and exception handling. |
| `05-checkout-sequence.puml` | Sequence | Request, authorization, transaction, tender, and stock behavior. |
| `06-inventory-receiving-activity.puml` | Activity | Receiving, counting, and recording fresh-produce stock. |
| `07-domain-class-model.puml` | Class/domain model | Business objects and their relationships. |
| `08-database-erd.puml` | Entity relationship | Proposed relational tables, keys, and cardinalities. |
| `09-sale-state-machine.puml` | State machine | Sale completion and reversal lifecycle. |
| `10-register-shift-state-machine.puml` | State machine | Register opening, reconciliation, and closing lifecycle. |
| `11-deployment-topology.puml` | Deployment | Logical hosting nodes and trust boundaries. |
| `12-release-backup-operations.puml` | Sequence | Release pipeline and backup/restore responsibilities. |
| `13-incident-response-activity.puml` | Activity | Detecting, triaging, resolving, and reviewing an incident. |
| `14-future-offline-sync.puml` | Sequence | Optional future offline queue; not assumed for MVP. |
| [`uml-venn-flowcharts/01-tenant-role-overlap.puml`](uml-venn-flowcharts/01-tenant-role-overlap.puml) | Role/use-case overlap | Proposed permissions for Owner, Tenant Admin, Manager, and Cashier; not an implementation grant. |
| [`uml-venn-flowcharts/02-access-domain-objects.puml`](uml-venn-flowcharts/02-access-domain-objects.puml) | Class/domain objects | Tenant and platform memberships, scoped role grants, support access, and audit objects. |
| [`uml-venn-flowcharts/03-platform-role-boundary.puml`](uml-venn-flowcharts/03-platform-role-boundary.puml) | Use case | Separate platform lifecycle, billing, support, and tenant-data boundaries. |
| [`uml-venn-flowcharts/04-authorization-request-flow.puml`](uml-venn-flowcharts/04-authorization-request-flow.puml) | Activity | Server-side authentication, scope resolution, authorization, denial, and audit flow. |
| [`uml-venn-flowcharts/05-secure-network-topology.puml`](uml-venn-flowcharts/05-secure-network-topology.puml) | Deployment | Vendor-neutral network zones and allowed application/data paths. |
| `model-notes.md` | Model documentation | Assumptions, data rules, security, operations, and decisions. |

## Viewing the diagrams

The `.puml` files are plain-text PlantUML sources. Open them in a PlantUML-compatible editor or renderer to create SVG/PNG diagrams. Keep the `.puml` source under version control; generated images are optional review artefacts.

## Modeling conventions

- **Tenant** means one subscribing retailer. A branch is a store belonging to a tenant.
- The backend is authoritative for permissions, prices, tax calculation, sale completion, and stock movements.
- Completed transactions are retained as history; correction is represented by linked refunds, voids, or compensating movements.
- Cardinalities are logical and must be confirmed during database design.
- Payment authorization, offline checkout, hardware protocols, and SaaS billing integrations depend on provider and business decisions.
- Diagrams show a proposed modular monolith, not a requirement to deploy every module as a separate service.
- The role and platform-access diagrams under `uml-venn-flowcharts/` refine the broad use-case view. Their role assignments are proposals; current implementation status and open policy decisions are documented in `../platform-administration/`.

## Review checklist

Confirm the sales, returns, unit conversion, costing, tax, inventory, register, and SaaS subscription rules with business stakeholders. Have the information systems lead review tenant isolation, security boundaries, integrations, data retention, backup/recovery, and deployment. Update the requirements and diagrams together when a decision changes.
