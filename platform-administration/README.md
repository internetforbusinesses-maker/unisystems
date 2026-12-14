# UniSystems Platform Administration and Access Design

**Status:** Proposed target design; business, security, and operations approval required
**Version:** 0.1

This folder documents how retailer-side roles and UniSystems platform operations should be separated. It is an architecture and process proposal, not proof that the controls are implemented or a compliance claim.

## Documents

| Document | Purpose |
|---|---|
| [Role and permission model](01-role-and-permission-model.md) | Tenant and platform roles, scope, permission examples, and domain objects. |
| [Tenant role workflows](02-tenant-role-workflows.md) | Bootstrap, invitations, access changes, offboarding, and tenant lifecycle steps. |
| [Platform operations and support access](03-platform-operations-and-support-access.md) | Platform roles and a default-deny, time-limited support access process. |
| [Server-side authentication and authorization](04-server-side-authentication-and-authorization.md) | Request trust boundaries, policy enforcement, data scoping, and security tests. |
| [Network topology and reliability](05-network-topology-and-reliability.md) | Logical network zones, service flows, resilience, monitoring, and recovery. |

Related diagrams are in [`../uml-planning/uml-venn-flowcharts/`](../uml-planning/uml-venn-flowcharts/). They are editable PlantUML proposals.

## Current implementation versus target

The local API currently has tenant roles `ADMIN`, `MANAGER`, and `CASHIER`. Authentication selects a tenant at login, and the API derives tenant scope from the signed token. The codebase does not yet have a distinct tenant `OWNER` role or a separate platform-operator authorization domain. These documents describe a recommended future model; do not treat the proposed role names, workflows, or platform console as already implemented.

Before rollout, reconcile the existing `ADMIN` role and any bootstrap accounts with the approved owner/admin policy. Never infer platform authority from tenant `ADMIN`, and do not silently promote existing accounts to `OWNER`.

## Design principles

- Tenant owners control their own tenant; UniSystems platform operators control platform lifecycle. These are separate authority domains.
- Deny access unless a server-side policy explicitly grants it for the authenticated principal, tenant, branch, resource, and action.
- Tenant and branch IDs from a client are selectors at most, never evidence of authority.
- Platform support receives no tenant business-data access by default.
- High-impact actions are attributable, reviewable, and revocable; support access is narrow and time-limited.
- Keep the initial architecture as a modular application unless requirements demonstrate a need for separately deployed services.
- Hosting provider, identity provider, jurisdiction, retention, availability objectives, and support commitments remain decisions to approve.

## Approval and implementation

The sponsor/product owner approves role semantics and tenant lifecycle policy. The technical/security lead approves enforcement design and threat controls. Operations approves support access, incident procedures, backups, and production access. Implement server-side controls and negative authorization tests before relying on UI role navigation.
