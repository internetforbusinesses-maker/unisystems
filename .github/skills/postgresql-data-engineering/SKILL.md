---
name: postgresql-data-engineering
description: Use when designing or changing UniSystems PostgreSQL tables, constraints, indexes, query patterns, data migrations, or stock/financial records.
---

# PostgreSQL Data Engineering

## Schema rules

- Use migrations as the versioned schema source; test both clean install and supported upgrade paths.
- Include tenant keys on tenant-owned records and branch keys where branch-scoped. Enforce relationship consistency, ideally with tenant-aware constraints where practical.
- Use foreign keys, uniqueness, check constraints, and indexes to enforce business invariants.
- Use exact numeric/decimal types for money and configured quantity precision; store explicit currency and unit.
- Preserve sale-line price/tax/quantity snapshots and append-only stock movement history.
- Define whether on-hand stock is ledger-derived or maintained transactionally with a reconciliation strategy.
- Scope idempotency keys and unique business identifiers appropriately by tenant.
- Avoid unsafe destructive migrations; document backfill, lock, rollback/forward-recovery, and retention effects.

## Review checklist

Check query plans for reporting workloads, pagination and tenant filters, concurrent writes, timestamp/timezone handling, retention, backup/restore, and migration behavior. Never use production customer data in fixtures or local development.
