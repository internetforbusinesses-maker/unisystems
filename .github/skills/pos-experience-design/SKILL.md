---
name: pos-experience-design
description: Use when designing cashier checkout, register workflows, scanning, tender, receipts, errors, or retail-device interactions in UniSystems.
---

# POS Experience Design

## User context

Cashiers work under time pressure and use keyboard, touch, barcode scanners, and possibly scales. Managers need safe, reviewable stock and cash-up workflows. Design for store lighting, common screen sizes, accessibility, and recovery from mistakes.

## Design rules

- Make product lookup, quantity entry, basket review, and payment status prominent.
- Support keyboard/scanner flow and predictable focus; test with the actual supported devices.
- Show units, quantities, prices, totals, and discounts clearly before completion.
- Distinguish pending, failed, queued, and durably completed transactions. Never display success before server confirmation.
- Prevent accidental double-submit while still allowing safe retry with the same operation identifier.
- Confirm destructive or high-impact actions and provide permission-aware recovery paths.
- Use accessible labels, contrast, keyboard navigation, validation messages, and focus management.
- Keep manager workflows such as receiving and waste entry explicit about branch, units, reason, and resulting stock.

## Validation

Prototype realistic tasks with cashiers and managers. Record completion time, errors, confusion, and device problems. Do not infer that a workflow is usable from a developer demo alone.
