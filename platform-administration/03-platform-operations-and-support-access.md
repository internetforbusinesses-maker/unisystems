# Platform Operations and Support Access

**Status:** Proposed least-privilege model; operations and security approval required

## 1. Platform roles

| Role | Allowed purpose | Default tenant-data access |
|---|---|---|
| **Platform Owner** | Approve platform governance, critical configuration, emergency actions, and privileged staff assignments. Use strong authentication and separation of duties. | None. |
| **Platform Administrator** | Provision, suspend, or reactivate tenants; manage platform configuration and service lifecycle within approved policy. | None to retail business records. |
| **Billing Operations** | Manage subscription plan/status and billing references after SaaS billing is approved. | No sale lines, customer/staff content, retail tenders, or stock records. |
| **Support Agent** | View support ticket metadata and non-sensitive operational diagnostics; guide a tenant user. | None by default. |
| **Security / Incident Responder** | Investigate security events, manage security controls, and request narrowly scoped emergency access. | Audit/security metadata as authorized; tenant content only through a recorded, exceptional grant. |

One person may perform more than one function only when approved and recorded; high-impact actions should use separation of duties where practical. Define a named role owner and regular access-review cadence before production. Do not create shared platform accounts.

## 2. Support access is default-deny

Support agents do not receive tenant access merely because they can administer tenant lifecycle, view a tenant's subscription status, or see a tenant identifier. There must be no standing “view as customer” permission and no direct support access to production database credentials.

Use a **SupportAccessGrant** only when a specific issue cannot be resolved from non-sensitive diagnostics:

1. Open a support case and record the affected tenant, requested data/actions, business reason, and expiry.
2. Request only the minimum permission and time needed. Read-only access is the default.
3. Obtain tenant Owner approval and a separate authorized platform/security approver. If an urgent incident prevents Owner approval, require the documented incident/break-glass path and notify the tenant as soon as safe.
4. Issue a short-lived grant bound to the named support user's identity, one tenant, approved permissions, and case ID. The grant cannot be reused for another tenant or action.
5. Show a clear support-access indicator to the operator; prohibit silent impersonation. Prefer a support view with its own identity and audit attribution.
6. Log each read or write with actor, tenant, grant/case ID, action, resource category, timestamp, and result. Do not log full sensitive payloads, tokens, credentials, or payment-card data.
7. Revoke automatically at expiry and immediately when the case ends. Review use and approval afterward; notify the Owner according to the agreed policy.

Access to tenant records must go through the application authorization path, not direct database access. Break-glass access is incident-scoped, time-limited, alerted, and reviewed after the event. An emergency mechanism must not become a routine bypass.

## 3. Platform administrative actions

Tenant creation, suspension, reactivation, plan changes, and closure should be separate permissioned actions with an explicit reason and tenant identifier. Use confirmation for destructive or customer-impacting actions, and require a second approver for suspension/closure or other high-impact changes if the operating model supports it.

Platform operators may see the minimum account/lifecycle metadata required for those actions. Keep subscription billing and retail tender processing in separate modules, permissions, data paths, and audit categories.

## 4. Platform identity and workstation controls

- Use an established identity system and strong, phishing-resistant MFA for platform and tenant-Owner privileges where supported.
- Keep platform accounts separate from day-to-day retailer accounts; prohibit shared identities.
- Limit privileged access to managed operator devices and an approved administrative access path. Network location is defense in depth, not a replacement for identity and authorization.
- Use just-in-time elevation for privileged tasks, record approvals, and remove temporary grants automatically.
- Store service and signing secrets in approved secret storage, separate by environment, rotate under an owned procedure, and never expose them to the browser or logs.
- Review platform and support grants regularly and immediately on role change or staff departure.

## 5. Evidence and operational response

Maintain tamper-resistant, access-controlled audit events, synchronized timestamps, correlation IDs, and alerts for new privileged grants, support data access, break-glass use, repeated denials, and tenant lifecycle changes. Limit audit visibility to authorized reviewers and define retention only after jurisdictional and contractual review.

If unauthorized support or platform access is suspected: revoke the grant/session, preserve relevant audit evidence, contain the affected identity, notify the incident owner, assess tenant impact, follow the approved tenant-communication/legal process, and record corrective actions. RACI, support hours, notification timelines, and incident obligations remain to be assigned and approved.
