# Network Topology and Reliability

**Status:** Logical target design; hosting, region, and service objectives unselected

## 1. Design goals

The topology should keep databases and secrets off the public internet, expose only required web/API entry points, isolate retailer and platform authority in application policy, and provide controlled paths for privileged operations. Tenant separation is enforced by server-side authorization and data constraints; separate URLs or network zones alone do not provide tenant isolation.

The diagram in [`../uml-planning/uml-venn-flowcharts/05-secure-network-topology.puml`](../uml-planning/uml-venn-flowcharts/05-secure-network-topology.puml) is logical. It does not choose a cloud provider, region, firewall product, WAF, container orchestrator, or deployment style.

## 2. Logical zones and allowed flows

| Zone | Components | Allowed flows and controls |
|---|---|---|
| **Retail user device** | Supported browser, POS/management UI, supported peripherals. | Outbound HTTPS only to the published application entry point. Do not store platform secrets or treat local role state as authoritative. |
| **Platform operator device** | Managed administrative workstation and platform console. | Strong authentication/MFA and approved administrative access path; only named platform authorities reach platform functions. A network allowlist is supplemental, not sufficient authorization. |
| **Public edge** | TLS termination/reverse proxy and, if justified, edge filtering/rate limits. | Accept required HTTPS traffic; route static app and API traffic to approved application endpoints. Keep health endpoints minimal and avoid exposing internal diagnostics. |
| **Application zone** | Static retailer UI, separate platform-admin UI surface, and Java/Spring modular API. | Private service-to-service connections; separate API route namespaces and authorities for tenant and platform operations. Support uses the application grant flow, never a direct data-store path. |
| **Data zone** | PostgreSQL and encrypted backup/restore targets. | Database reachable only from authorized application/operations paths over private networking. No public database endpoint or routine support query access. Backups have separate access controls and encryption. |
| **Operations zone** | Secret manager, monitoring, logs, audit storage, deployment/administration tooling. | Workload identities receive least-privilege secret access. Audit and security signals are access-controlled, retained under approved policy, and alerted on. |
| **External providers** | Identity provider, payment provider, notification service if selected. | Outbound TLS connections only for approved integrations; validate callbacks and provider identities. Payment secrets stay server-side; never store card security data. |

Separate frontend origins or deployment artifacts for retailer and platform interfaces can reduce accidental exposure, but they do not replace separate server-side authorities. A single modular backend is acceptable initially if route policies, service checks, data access, and audit are kept distinct and tested.

## 3. Network and application controls

- Enforce TLS for browser and service traffic; select certificate management and minimum protocol policy during hosting design.
- Keep PostgreSQL, backups, secrets, and internal monitoring endpoints private. Restrict inbound and outbound traffic to documented needs.
- Use workload/service identities rather than shared static credentials where the selected platform supports them.
- Separate development, staging, and production networks, databases, secrets, and identities. Never use production data casually in lower environments.
- Apply request size/time limits, rate limits, safe error responses, and abuse monitoring at appropriate boundaries.
- Do not allow direct database access from public clients, the platform console, or support tooling.
- Keep platform administrative actions and tenant business operations in distinct authorization paths even when they share an application runtime.

## 4. Reliability and scaling approach

Start with the proposed modular monolith and managed PostgreSQL on private networking. Scale the application runtime horizontally only when deployment and session design support it; use database connection limits, backups, migration discipline, and monitored capacity. Do not introduce microservices, queues, database-per-tenant, or a specific cloud product without validated requirements.

Before production, assign owners and agree service availability targets, support hours, expected load, data residency, retention, RPO, and RTO. These values are currently unresolved and must not be represented as commitments.

Monitor API availability/latency, authentication and authorization denials, transaction failures, database health/capacity, integration errors, privileged grants, tenant lifecycle operations, and backup/restore health. Use privacy-conscious structured logs and alerts with named responders. Avoid logging tokens, passwords, payment-card data, or sensitive retail payloads.

Version and review database migrations; test them against PostgreSQL in staging. Encrypt backups, restrict backup access, and prove recovery with isolated restore exercises. Define release smoke checks, rollback/forward-recovery steps, incident containment, tenant communication, and post-incident review before go-live.

## 5. Failure and recovery boundaries

- If identity or current membership cannot be verified, deny protected business actions; do not fall back to a client-supplied role.
- If the database is unavailable, do not report a sale or privileged change as successful. Offline checkout is a separate, undecided product capability.
- If an optional provider fails, surface an explicit pending/failure state and preserve transaction integrity; never infer provider success.
- If audit capture for a required privileged action fails, fail closed for that action or use a specifically designed durable audit mechanism; do not silently proceed.
- If support-grant validation is unavailable, tenant-data access remains denied.
- Restore and recovery exercises must verify both data integrity and tenant/permission boundaries, not only service startup.
