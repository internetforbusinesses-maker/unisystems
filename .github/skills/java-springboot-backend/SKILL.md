---
name: java-springboot-backend
description: Use when implementing or reviewing UniSystems Java/Spring Boot APIs, domain rules, authorization, transactions, integrations, or backend tests.
---

# Java and Spring Boot Backend

## Project conventions

Follow the approved package structure in `project-planning/11-mvp-source-structure.md`. Keep controllers thin, validate request DTOs, put business rules in application/domain services, persist through repositories, and return explicit response DTOs rather than database entities.

## Safety and correctness

- Resolve tenant and branch membership from authenticated server-side identity on every operation.
- Apply authorization to reads, writes, reports, exports, background work, and object identifiers.
- Enclose sale/tender/stock changes in an explicit transaction and define payment failure/unknown-result handling.
- Make retries idempotent and distinguish declined, pending, failed, and completed states.
- Use decimal-safe monetary values and explicit units/quantity precision; avoid floating-point money.
- Preserve transaction snapshots and use reversals/adjustments rather than silently editing posted history.
- Normalize errors without exposing stack traces, secrets, or provider-sensitive details.
- Keep external identity, payment, notification, and hardware dependencies behind interfaces.

## Verification

Add focused unit tests for business rules and integration tests for transaction rollback, tenant scoping, idempotency, and state transitions. Use repository conventions for dependencies and configuration; never put production secrets in source.
