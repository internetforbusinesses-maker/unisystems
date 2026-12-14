---
name: payment-integrations
description: Use when designing or implementing UniSystems card or electronic tender integrations, provider callbacks, refunds, reconciliation, or payment failure handling.
---

# Payment Integrations

## Security boundary

Use a selected, supported payment provider through a narrow adapter. Do not store or log primary account numbers, CVV/security codes, PINs, payment credentials, or raw provider secrets. Keep provider credentials in approved secret storage. Confirm applicable payment-security obligations with the provider and qualified specialists.

## Correctness

- Define authorized, declined, pending, reversed, refunded, and unknown outcomes.
- Never treat a timeout or unknown provider response as a completed payment.
- Use provider idempotency and UniSystems operation references to make retries safe.
- Verify webhook signatures, event identity, replay handling, and state transitions.
- Reconcile provider settlement records against recorded tenders; do not equate POS tender entry with settlement.
- Define how payment authorization and database commit failures are compensated or resolved.
- Keep provider-specific behavior behind the adapter and record only permitted references/statuses.
- Keep customer subscription billing separate from retail sale tenders.

## Delivery

Use provider sandbox/test credentials only in non-production. Test declines, timeouts, duplicate callbacks, delayed settlement, refund, partial refund, and reconciliation. Never invent support for offline authorization.
