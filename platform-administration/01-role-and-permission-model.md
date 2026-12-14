# Role and Permission Model

**Status:** Proposed target model; approval required

## 1. Authority boundaries

UniSystems has two distinct authorization domains:

1. **Tenant authority** governs one retailer's business records and configuration.
2. **Platform authority** governs the UniSystems service and tenant lifecycle.

A person may hold both kinds of authority only through separately granted identities/assignments and review. A tenant role must never imply platform authority. Platform employment or support duties must never silently grant access to retailer records.

The tenant is the root data boundary. Branch and register assignments further restrict operational access. The server resolves the effective scope from the authenticated identity and current grants; request parameters cannot widen it.

The local API currently has tenant roles `ADMIN`, `MANAGER`, and `CASHIER`; it does not yet have a distinct `OWNER` role or a separate platform-operator authorization domain. These documents describe a recommended target, not implemented controls. Reconcile existing `ADMIN` accounts with approved owner/admin policy before migration; never infer platform authority from `ADMIN` or silently promote an account to `OWNER`. The current enum is `backend/src/main/java/com/unisystems/pos/tenant/TenantRole.java`.

## 2. Domain objects

These are logical objects, not a finalized database schema.

| Object | Responsibility | Important constraints |
|---|---|---|
| **UserAccount** | Login identity and account state. | Disable access centrally; do not duplicate credentials for each role. |
| **Tenant** | Retailer/business boundary and lifecycle state. | Every tenant-owned record belongs to exactly one tenant. |
| **Branch / Register** | Store and checkout location within a tenant. | IDs must be checked against the active tenant and grant. |
| **TenantMembership** | Links a user to a tenant with active/invited/suspended status. | A user may belong to multiple tenants; each membership is independent. |
| **RoleAssignment** | Assigns an approved tenant role to an active membership. | Role assignment is tenant-scoped; owner assignment uses an explicit ownership workflow. |
| **BranchGrant** | Restricts a membership's permitted branches or registers. | No grant means no branch-level access where branch scope is required. |
| **PermissionDefinition** | Stable action such as `inventory.receive` or `staff.invite`. | Permission keys are server-owned, versioned, and not arbitrary client input. |
| **PlatformMembership / PlatformRoleAssignment** | Grants service-operations permissions. | Kept separate from TenantMembership and its role assignments. |
| **SupportAccessGrant** | Temporary, purpose-bound access to specific tenant data, if approved. | Default absent; tenant, purpose, approver, permissions, expiry, and revocation are recorded. |
| **AuditEvent** | Records security-sensitive and business-impacting actions. | Append-only behavior is preferred; do not log secrets or unnecessary record contents. |

The corresponding object relationships are shown in [the access-object diagram](../uml-planning/uml-venn-flowcharts/02-access-domain-objects.puml).

## 3. Proposed tenant roles

| Role | Default scope | Intended authority | Explicit limits |
|---|---|---|---|
| **Owner** | Entire tenant; branch access can still be assigned separately for register work. | Tenant-wide business oversight; manage tenant administrators and staff; configure tenant and branches; access tenant reports and exports; initiate ownership transfer or tenant closure requests. | Cannot administer UniSystems or another tenant. Subscription changes may require a separate billing permission if introduced. |
| **Tenant Admin** | Entire tenant for approved administrative tasks; branch operational access is separately scoped. | Invite/deactivate staff, assign approved non-owner roles, configure branches/registers and operational settings, and review tenant reports. | Cannot grant `OWNER`, transfer ownership, close the tenant, or bypass a separate billing/retention policy. |
| **Manager** | Assigned branch(es), and assigned register(s) for shift work. | Manage products and approved prices, receive deliveries, count stock, record waste, close/reconcile shifts, and view branch reports. Refunds, overrides, and sensitive changes require their own permissions and policy. | Cannot manage tenant membership, elevate roles, or access unassigned branches. |
| **Cashier** | Assigned register and active shift; access to products needed for checkout. | Sign in, open/operate/close an assigned shift, create sales, issue receipts, and view permitted own-shift details. | No staff administration, stock adjustments, role changes, tenant-wide reports, or refund authority unless separately and explicitly granted. |

Owner and Tenant Admin are not interchangeable. A Tenant Admin may perform day-to-day administration without owning the business or exercising owner-only lifecycle decisions. An Owner need not automatically be assigned a cashier register.

### Permission summary

“Assigned” below means that a current server-verified branch/register grant exists. No UI selection can create that grant.

| Action | Owner | Tenant Admin | Manager | Cashier |
|---|---|---|---|---|
| Create sale / operate shift | Only when assigned to a register | Only when separately assigned | Only when assigned | Assigned register and active shift |
| Receive/count stock or record waste | Tenant-wide oversight; branch grant for operation | Approved tenant/branch scope | Assigned branch | No |
| Manage products and approved prices | Tenant-wide | Approved tenant-wide | Approved catalogue capability | No |
| View reports | Tenant-wide | Tenant-wide if granted | Assigned branches | Own permitted shift only |
| Create return/refund | Only with explicit permission and policy | Only with explicit permission and policy | Only with explicit permission and policy | No by default |
| Invite staff / assign non-owner roles | Yes, within policy | Yes, within delegation limits | No by default | No |
| Configure business, branches/registers, and approved receipt/tax/currency settings | Yes | Approved operational settings | No by default | No |
| Grant/transfer Owner or close tenant | Owner-only workflow | No | No | No |
| Administer UniSystems or another tenant | No | No | No | No |

This is a proposed starting matrix. Each permission still requires tenant/branch/resource/state checks; business approval may change the matrix.

## 4. Proposed platform roles

Platform roles are defined in [platform operations and support access](03-platform-operations-and-support-access.md). In summary:

- **Platform Owner:** governance and emergency authority over the service; no default retailer-data access.
- **Platform Administrator:** tenant provisioning and service-state operations; no default access to retail records.
- **Billing Operations:** subscription metadata and billing operations only, once approved; no access to retail sale/tender details.
- **Support Agent:** ticket metadata and approved diagnostics; no tenant business-data access by default.
- **Security/Incident Responder:** security event investigation and controlled incident access; no standing business-data access.

These roles should be granted to named individuals, protected with strong authentication, and reviewed periodically. Shared operator accounts are prohibited.

## 5. Permission design

Use explicit permission keys, not scattered checks against display names. A policy decision combines:

`principal + active membership + tenant + branch/register + resource + action + current state`

Examples:

| Permission | Example constraints |
|---|---|
| `sale.create` | Active tenant membership; assigned branch/register; shift open; sale rules satisfied. |
| `shift.open` / `shift.close` | Assigned register; valid shift state; close variance policy satisfied. |
| `inventory.receive` / `inventory.count` / `inventory.waste.record` | Manager or explicitly permitted admin; branch grant; reason/quantity validated. |
| `refund.create` | Explicit role permission, eligible original sale in the same tenant, approved reason and refund rules. |
| `report.branch.read` | Report branch belongs to tenant and is within the user's branch grant. |
| `staff.invite` / `staff.role.assign` | Tenant Admin or Owner; role is below or within the grantor's authority; branch scope is constrained. |
| `tenant.owner.transfer` | Current active Owner; explicit confirmation and audit; never available to a platform support role. |
| `platform.tenant.lifecycle` | Approved platform role; tenant lifecycle resource only; audit and reason required. |
| `support.tenant.data.read` | No standing grant; only an active approved SupportAccessGrant, within its tenant, purpose, permissions, and expiry. |

Fail closed for missing, unknown, expired, or conflicting grants. Do not rely on role inheritance as a hidden rule: compose roles through a reviewed permission map. Where users hold multiple tenant roles, define the effective grant as the approved union within the active membership and branch scope, while explicit deny/tenant state rules still apply. Platform and tenant permissions never union across domains.

## 6. Role administration safeguards

- Only an Owner can grant or transfer Owner authority. Require a deliberate, audited workflow; do not permit removal or suspension of the last active Owner.
- A Tenant Admin can assign only approved roles and scopes, and cannot grant authority beyond their own allowed delegation.
- A Manager can nominate staff changes only if the product owner explicitly grants that permission; the default is no role administration.
- Disable or reduce access promptly when a membership, branch grant, or account is revoked. Revoke active sessions/tokens or ensure each request observes the current membership state.
- Tenant role changes must not affect platform roles. Platform role changes must not affect tenant membership.
- Retain an auditable record of grantor, grantee, prior role/scope, new role/scope, timestamp, and reason.

## 7. Decisions still requiring approval

Confirm whether a tenant may have multiple Owners, whether Tenant Admins may export all tenant data, which manager actions need approval, the required owner recovery/transfer process, and whether subscription administration is owner-only or a separate permission. These are policy decisions, not implementation defaults.
