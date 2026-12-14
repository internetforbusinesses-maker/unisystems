---
name: saas-lifecycle-and-tenant-operations
description: Use when designing tenant onboarding, subscription plans, entitlements, support access, tenant data export, cancellation, or SaaS administration for UniSystems.
---

# SaaS Lifecycle and Tenant Operations

## Scope

Design the whole customer lifecycle: prospect/trial if approved, tenant provisioning, business/branch setup, plan and entitlement changes, service status, support, data export, cancellation, retention, and deletion. Keep this separate from each retailer's checkout/payment workflow.

## Controls

- Every customer-owned resource is scoped to the tenant and optionally branch.
- Provisioning is repeatable and auditable; failed provisioning must not create ambiguous partial tenants.
- Plan limits are checked server-side and communicated clearly; define grace, suspension, and reactivation behavior.
- Support access is least-privilege, time-bound where possible, and audited.
- Give customers a documented export and closure path. Define records retained for business/legal needs and who approves deletion.
- Treat billing-provider webhooks as untrusted until signature, event ID, replay, and state are verified.
- Do not invent pricing, grace periods, retention periods, or legal obligations; record them as owner decisions.

## Delivery

Separate pilot tenant operations from self-service public onboarding. Add automation only after subscription policy, support ownership, and failure recovery are agreed.
