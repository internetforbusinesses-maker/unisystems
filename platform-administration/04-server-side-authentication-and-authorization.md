# Server-Side Authentication and Authorization

**Status:** Proposed implementation architecture; security review required

## 1. Trust boundary

The browser is untrusted. It may present a valid identity token and request a tenant, branch, register, or resource, but it cannot establish its own permissions. The backend is authoritative for account state, tenant membership, role grants, branch scope, resource ownership, and business-state rules.

Authentication answers **who is this principal?** Authorization answers **may this principal perform this action on this resource in this scope now?** A signed token is not a substitute for the latter.

## 2. Request authorization pipeline

For every protected API request:

1. Validate the session/token signature, issuer, audience, expiry, not-before, and permitted algorithm; reject malformed or missing credentials.
2. Resolve a stable user subject and confirm that the account is active.
3. Resolve the requested active tenant only by checking a current, active membership for that subject. Do not rely on client tenant claims or a stale role claim.
4. Resolve branch/register scope and confirm the resource belongs to the resolved tenant and is within the membership's grant.
5. Evaluate the action against the server-owned permission policy and current resource/business state.
6. Execute a tenant- and branch-constrained database operation; keep transaction boundaries explicit for financial/stock changes.
7. Record required audit events and return the minimum response data.

Any missing, expired, unknown, or inconsistent authority fails closed. Return stable authorization errors without revealing whether another tenant's object exists.

The diagram is [request authorization flow](../uml-planning/uml-venn-flowcharts/04-authorization-request-flow.puml).

## 3. Identity and session guidance

Use an established identity provider/protocol where selected; do not invent password hashing, token signing, or recovery cryptography. If local credentials remain in scope, use a well-maintained password encoder and policy, login throttling, secure password reset/invitation flows, session protection, and MFA for privileged users where supported.

Use short-lived access sessions and a reviewed refresh/revocation strategy. On role removal, account deactivation, tenant suspension, or support-grant expiry, access must stop promptly. For privileged operations, verify current server-side grants rather than trusting long-lived role claims. Protect signing keys and other secrets in managed secret storage and separate development, staging, and production credentials.

The current local API uses email/password plus a tenant slug at login and issues a signed access token containing a tenant and role. Its README also identifies login throttling and forced first-login password change as pre-pilot gaps. The target design must validate current membership/grants and implement revocation behavior; these documents do not claim those controls are complete.

## 4. Authorization enforcement points

- **HTTP/security layer:** authenticate all routes except a minimal, explicit public allowlist; protect tenant and platform route namespaces with separate authorities.
- **Application/service layer:** enforce action permissions and business policy in every service operation. Controller annotations can be an additional coarse gate, not the only check.
- **Repository/data layer:** include tenant and branch predicates in reads, updates, deletes, reports, exports, and lookups. Constrain background jobs to an explicit system principal and tenant context.
- **Database integrity:** use tenant-aware foreign keys and uniqueness constraints where appropriate. Database row-level security may be considered as defense in depth only after connection-pooling and operational behavior are designed; it does not replace application authorization.
- **Frontend:** use permissions to shape navigation and explain unavailable actions, but never trust hidden controls as access control.

For object lookups, first constrain by authorized tenant/scope; then resolve the identifier. Avoid insecure direct-object-reference behavior where a valid identifier can bypass scope. Apply the same rules to search, filters, exports, reports, asynchronous jobs, and support tools.

## 5. Platform and support boundary

Tenant endpoints accept only tenant authorities and resolve their membership server-side. Platform endpoints accept only platform authorities. A platform role does not create a tenant membership or support grant. A support request must pass the separate SupportAccessGrant checks in [the support-access process](03-platform-operations-and-support-access.md), including tenant binding, allowed actions, approver, purpose, expiry, and revocation.

Do not expose a generic impersonation endpoint. Do not give the platform application direct database credentials for tenant reads. If support access is later approved, use explicit named attribution through application services and audit every access.

## 6. Verification requirements

Automated tests must cover:

- unauthenticated, expired, malformed, revoked, and inactive-user requests;
- a tenant user accessing another tenant by changing URL, body, header, filter, search, or object ID;
- branch/register scope escalation and unauthorized report/export access;
- role assignment beyond the grantor's authority, owner transfer, and last-owner removal;
- membership/role/session revocation and tenant suspension during an active session;
- platform staff trying to use tenant endpoints without membership or SupportAccessGrant;
- support grant wrong-tenant, wrong-action, expired, revoked, unapproved, and replay cases;
- background jobs and retries preserving tenant scope and transaction integrity.

Run integration tests against PostgreSQL migrations before a pilot; H2-only success is not evidence that production database constraints and policies work.
