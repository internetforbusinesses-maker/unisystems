# Deployment and Support Plan

**Status:** Draft — operational ownership and targets pending  
**Version:** 0.1

## 1. Environments

- **Development:** isolated developer/test data; no production secrets or unnecessary personal data.
- **Test/staging:** production-like configuration for integration, acceptance, and pilot testing.
- **Production:** restricted access, monitored, backed up, and used only for live business activity.

Keep configuration and secrets outside source control. Use separate credentials and data stores for each environment. Promote reviewed application artifacts through a repeatable pipeline; do not make untracked manual production changes.

## 2. Release and database changes

Use versioned builds, code review, automated checks, and documented release notes. Database schema changes must use reviewed migrations and be tested against a representative prior version. Prefer backward-compatible changes where possible; take a verified backup before high-risk migrations. Define a rollback or forward-recovery procedure for every production release.

Use feature flags where appropriate for staged rollout. Record release version, migration status, approver, time, and any incident or rollback.

## 3. Monitoring and operations

Monitor application availability, API errors/latency, failed sign-ins, database health/capacity, transaction failures, payment-provider errors, and background/synchronisation queues if applicable. Alert on actionable faults and assign an owner. Do not include passwords, card data, or unnecessary personal information in logs.

Agree service hours, availability objective, support response expectations, and escalation contacts before launch. Provide a clear method for staff to report a checkout or stock issue and capture a transaction reference without exposing sensitive data.

## 4. Backup, recovery, and continuity

Agree Recovery Point Objective (maximum acceptable data loss) and Recovery Time Objective (maximum acceptable restoration time) with the business. Configure automated encrypted backups and retention consistent with legal and business needs. Test restoration into an isolated environment before go-live and on a scheduled basis. Document who can initiate recovery and how store operations continue during an outage.

## 5. Security and access administration

Restrict production access to named, authorised personnel and review it regularly. Use MFA for privileged access where available. Remove access promptly when roles change. Store secrets in an approved secret manager, rotate them when needed, and maintain an incident response contact list. SaaS operator access to customer information must be justified, limited, and audited.

## 6. Pilot, training, and rollout

Before pilot, configure the branch and products, validate opening stock, test hardware and payment flows, and train cashiers/managers using realistic scenarios. Keep a feedback and defect log. During pilot, monitor service and transaction integrity and provide a named escalation contact.

Roll out in controlled stages. Confirm readiness and acceptance before each expansion. Prepare user guides for checkout, returns, receiving, stock counts, waste, shift close, and issue reporting.

## 7. Support and customer lifecycle

Define support ownership, hours, severity categories, response targets, status communication, and escalation procedures. Provide business data export and a documented cancellation/retention/deletion process. Define how subscription expiry affects access without unexpectedly blocking lawful data export or business-critical transaction records.

## 8. Go-live checklist

- Sponsor/product owner acceptance recorded.
- Production tenant, users, roles, products, units, tax, and branch configuration reviewed.
- Supported hardware and payment flow tested.
- Security and tenant-isolation checks passed.
- Monitoring, alerting, support contacts, and incident process active.
- Backup completed and restore test evidence available.
- Staff trained; known limitations and offline behavior communicated.
- Release and recovery plan approved; go/no-go owner named.
