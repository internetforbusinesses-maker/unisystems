---
name: unisystems-saas-architecture
description: Use when designing UniSystems modules, APIs, tenant isolation, integrations, data flows, scalability, or cross-cutting SaaS behavior.
---

# UniSystems SaaS Architecture

## Baseline

Use the approved planning documents and UML as a proposal to validate, not immutable truth. The current direction is React/TypeScript, Java/Spring Boot, PostgreSQL, and a modular monolith. Avoid microservices or vendor commitments without a demonstrated requirement.

## Architecture duties

- Define module ownership, API contracts, transaction boundaries, data ownership, and failure behavior.
- Resolve authenticated tenant and branch scope on the server. Never authorize from a client-supplied tenant ID.
- Keep sale, tender result, stock movement, and idempotency behavior coherent across retries and failures.
- Separate retail payment processing from UniSystems subscription billing.
- Keep provider integrations behind interfaces and minimize external dependencies.
- Document security/privacy, availability, recovery, observability, and operational cost impacts.
- Preserve historical transaction meaning through snapshots and auditable reversals.
- Make sector-specific behavior configurable and explicitly scoped.

## Design review

For each material design, compare the simplest viable option with alternatives, state assumptions, outline failure modes, and update the UML/decision log. Identify unresolved product and compliance decisions rather than hiding them in code.

## Avoid

Do not introduce a cache, queue, microservice, offline mode, database-per-tenant, or cloud vendor merely because it is fashionable. Add it only when requirements, threat model, scale, or operations justify it.
