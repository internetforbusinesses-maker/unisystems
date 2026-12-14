# Role, Access, and Network Diagrams

**Status:** Proposed target architecture; approval required

These editable PlantUML diagrams complement the broader UML set in `../`. The role-overlap view illustrates shared permitted actions; it is not a literal geometric Venn diagram and does not imply automatic role inheritance. A role association is only a target permission proposal until implemented and tested server-side.

| File | View | Purpose |
|---|---|---|
| `01-tenant-role-overlap.puml` | Role/use-case overlap | Shows where Owner, Tenant Admin, Manager, and Cashier permissions may overlap. |
| `02-access-domain-objects.puml` | Domain/class objects | Shows tenant memberships, scoped grants, platform assignments, temporary support grants, and audit objects. |
| `03-platform-role-boundary.puml` | Platform use cases | Separates platform lifecycle operations from retailer data access. |
| `04-authorization-request-flow.puml` | Authorization activity | Shows server-side identity, membership, scope, policy, audit, and deny-by-default steps. |
| `05-secure-network-topology.puml` | Deployment/topology | Shows logical trust zones and allowed network paths without selecting a hosting vendor. |

Render the `.puml` sources with a PlantUML-compatible tool. Keep source files authoritative; generated images are optional review artifacts.

The matching operational and implementation notes are in [`../../platform-administration/`](../../platform-administration/README.md). Hosting region, identity provider, role semantics, tenant lifecycle policy, support commitments, and service objectives remain subject to approval.
