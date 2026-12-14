---
name: react-typescript-frontend
description: Use when implementing or reviewing UniSystems React and TypeScript UI, routing, state, forms, API integration, or frontend tests.
---

# React and TypeScript Frontend

## Project conventions

Follow `project-planning/11-mvp-source-structure.md`. Organize by feature; keep reusable visual primitives separate from domain screens. Use semantic HTML, accessible controls, explicit types, and the existing formatter/linter once configured.

## Implementation rules

- Treat API responses as untrusted input and handle loading, empty, validation, network, authorization, and server-error states.
- Keep authoritative pricing, tax, permissions, payment status, and inventory decisions on the backend.
- Do not expose secrets or trust role/tenant values from browser storage for authorization.
- Separate API transport types from UI form state where their lifecycles differ.
- Keep checkout fast and scanner/keyboard-friendly; see the `pos-experience-design` skill.
- Avoid oversized components; isolate product lookup, basket lines, tender entry, receipt, stock forms, and report filters.
- Follow the API contract and update frontend tests when behavior changes.

## Verification

Run the narrowest relevant unit/component tests, then type-check and lint. Cover input validation, duplicate submit protection, permission-aware navigation, and visible transaction outcomes. Never claim payment authorization from a frontend-only state.
