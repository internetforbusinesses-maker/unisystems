---
name: retail-systems-analysis
description: Use when eliciting or documenting retail workflows, business rules, use cases, requirements, and acceptance criteria for UniSystems.
---

# Retail Systems Analysis

## Analysis scope

Model common retail operations: business/branch setup, catalogue and pricing, checkout, tenders, returns, shifts, receiving, stock counts, adjustments, waste/loss, and reporting. Treat fresh-produce practices—weight sales, unit conversion, spoilage, and expiry batches—as configurable needs validated with the pilot, not universal requirements.

## Elicitation and specification

- Identify actor, trigger, preconditions, normal path, exception path, business rule, data captured, and outcome for each workflow.
- Observe real work and current forms/devices; separate observed facts from proposed improvements.
- Write requirements with stable IDs, priority, rationale, testable acceptance criteria, and owner.
- Record conflicting rules and unanswered questions in `project-planning/07-risks-assumptions-decisions.md`.
- Link business requirements to user stories, API/data behavior, and tests.
- Include permissions, audit evidence, failure behavior, and branch/tenant scope in relevant requirements.

## Retail rules to clarify

Confirm quantity precision and conversions, price effective dates, tax and rounding, negative-stock behavior, return disposition, waste reasons, stock valuation, shift variance approvals, receipt content, and provider/hardware capabilities with responsible business specialists.

## Quality bar

Requirements must be understandable by business users and verifiable by testers. Do not prescribe implementation unless needed for a constraint. Do not infer legal or accounting policy.
