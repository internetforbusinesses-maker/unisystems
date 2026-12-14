# Tenant Role Workflows

**Status:** Proposed implementation process; business policy approval required

## 1. Bootstrap the first tenant and Owner

1. A trusted provisioning path creates the tenant in a pending/active lifecycle state and records the initiating platform actor or approved bootstrap process.
2. The initial Owner is nominated through a verified business-controlled channel. Do not derive Owner authority from a generic tenant `ADMIN` role or an unverified email.
3. Verify the user's identity and tenant association, issue a single-use, expiring invitation, and require the user to establish their authentication method before activating the membership.
4. Bind the user to the tenant as `OWNER`; record who initiated and approved the grant.
5. Require strong authentication for the Owner account where supported, and ensure the tenant is not activated without a recovery/ownership procedure approved by the business.
6. Require the Owner to complete the guided **Business & Store Setup** workflow in Settings: business profile, branches/registers, only approved timezone/currency/receipt/tax settings, catalogue validation, and opening-stock readiness.
7. Record accountable reconciliation/sign-off for required catalogue and opening-stock items. Do not allow the first live shift while required setup items remain invalid or incomplete.

Bootstrap credentials and tokens must not be logged, emailed as reusable passwords, committed to source, or used as permanent production secrets.

The setup workflow should use existing tenant, branch/register, catalogue, and stock records as its source of truth. It is not a second configuration store or an assumption that every optional setting must be filled in.

## 2. Invite and assign a Tenant Admin, Manager, or Cashier

1. The Owner or permitted Tenant Admin selects a role from the server-provided allowed-role list.
2. The inviter selects tenant and, where required, branch/register scope. The server verifies the inviter may grant that role and scope.
3. Create an invitation with a single-use, unpredictable token stored only in a protected form, a short approved expiry, and a pending status.
4. Send a link through the approved notification channel. The invitee completes identity verification and establishes credentials or an approved identity-provider login.
5. On acceptance, revalidate invitation status, expiry, tenant status, and grantor authority; activate membership and write an audit event.
6. Require the user's first authenticated session to confirm appropriate recovery/security steps before granting high-impact operations.

Invitation lifetime, email/domain requirements, MFA policy, and identity-provider choice require product/security approval.

## 3. Change role, branch scope, or status

1. An authorized Owner/Tenant Admin submits a change with a reason.
2. The backend verifies the grantor's delegation ceiling, target membership, tenant boundary, requested permissions, and branch scope.
3. Apply the change transactionally and record before/after state in the audit trail without storing secrets.
4. Revoke or refresh sessions so removed privileges cease to work promptly. If immediate revocation cannot be guaranteed, restrict privileged actions until current grants are revalidated.
5. Notify affected users and the tenant Owner for high-impact role changes according to an approved notification policy.

Changes to the final active Owner are rejected except through the approved ownership-transfer/recovery process. A role change must never convert a tenant user into a platform operator.

## 4. Remove a user

An authorized administrator deactivates the tenant membership rather than deleting historical sale, shift, refund, stock, or audit attribution. The backend denies new requests for that membership, revokes active sessions, and records the actor, reason, and time. If the person remains a member of other tenants, those memberships are evaluated independently.

## 5. Switch between tenants or branches

The user may request a tenant or branch selection, but the server validates that the user has an active membership/grant for the requested scope on every relevant request. Never treat a client-supplied tenant ID, slug, branch ID, register ID, or object ID as authorization. Changing the selected tenant must not reuse permissions from the prior tenant.

## 6. Tenant lifecycle operations

Platform provisioning, suspension, reactivation, and closure are performed only by authorized platform operations. The lifecycle action changes the tenant state and access policy; it does not grant platform operators ordinary retail-data access. Tenant Owner notifications, appeal/recovery handling, export, retention, and deletion must follow policy approved for the applicable jurisdiction and contract.

Suspension should block new business operations predictably while preserving required records and supportability. Closure and deletion require an approved retention/export process; do not infer a legal retention period.

## 7. Audit and verification

Record successful and denied high-impact role/lifecycle operations, actor, target tenant, action, result, timestamp, and reason/correlation ID. Avoid recording passwords, access tokens, card data, and unnecessary personal data. Alert on repeated denied privilege escalation and unusual grant changes.

Test invitation replay/expiry, inactive users, cross-tenant IDs, branch escalation, last-Owner removal, role revocation during an active session, and tenant status transitions. Include database-integrity tests for tenant-aware relationships.
