---
name: quality-engineering
description: Use when planning or implementing UniSystems unit, integration, API, end-to-end, concurrency, migration, or acceptance tests.
---

# UniSystems Quality Engineering

## Risk-led testing

Prioritize money, inventory, tenant isolation, authorization, payment state, duplicate requests, and recovery. Trace each approved requirement to acceptance evidence. Prefer focused tests that fail on a real regression over tests that merely mirror implementation.

## Test layers

- Unit: pricing/tax/rounding, unit conversions, authorization rules, shift calculations, and state transitions.
- Integration: Spring services with PostgreSQL, migrations, transaction boundaries, provider adapters, and tenant filters.
- API/end-to-end: cashier checkout, returns, shift close, receiving, stock count, waste, reporting, and SaaS administration.
- Operational: deployment migration, backup restore, alerting, retry, and recovery behavior.
- Usability/accessibility: supported browser/device, scanner keyboard flow, focus, errors, and realistic store tasks.

## Essential invariants

- A failed sale cannot leave a partial sale/stock movement.
- A retry with the same idempotency key cannot create a duplicate.
- A tenant cannot read or alter another tenant's data through IDs, filters, exports, or background processing.
- Posted reversals preserve original history and actor/reason.
- Unit and currency mismatches are rejected or handled by explicit rules.
- Unknown payment status never appears as confirmed.
- Reports agree with the documented transaction and stock-cost semantics.

Run the narrowest relevant suite first and report actual commands/results. Do not hide skipped tests or turn a failing check into a success claim.
