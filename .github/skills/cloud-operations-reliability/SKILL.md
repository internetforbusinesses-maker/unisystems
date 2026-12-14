---
name: cloud-operations-reliability
description: Use when planning or changing UniSystems CI/CD, environments, hosting, observability, release, backup, recovery, reliability, or support operations.
---

# Cloud Operations and Reliability

## Operational model

Use development, staging, and production environments with separate data and credentials. Promote reviewed, versioned artifacts through automated checks and approval. Do not perform unapproved production operations.

## Reliability practices

- Define availability, support hours, RPO/RTO, scale, and incident ownership with the business before promising service levels.
- Monitor API health/latency, transaction failures, database health, provider errors, and backup/sync health where applicable.
- Use structured, privacy-conscious logs and actionable alerts with named owners.
- Treat database migrations as releases: review, test upgrade paths, plan rollback or forward recovery, and preserve backups for risky changes.
- Encrypt and monitor backups; prove recovery with isolated restore exercises.
- Document incident triage, communication, containment, recovery, and follow-up actions.
- Include cloud cost, data residency, access, and retention in platform decisions.

## Deployment safety

Prefer small staged releases, smoke checks, health verification, and explicit go/no-go gates. Keep secrets in approved secret storage. Do not introduce a cloud vendor or orchestration platform until requirements and operations capacity justify it.
