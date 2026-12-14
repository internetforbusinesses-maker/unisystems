---
name: application-security-privacy
description: Use when assessing or changing UniSystems authentication, authorization, tenant boundaries, privacy, audit, secrets, data retention, or security controls.
---

# Application Security and Privacy

## Threat priorities

Protect cross-tenant confidentiality, retail transaction integrity, privileged operations, authentication sessions, payment references, and customer/staff personal data. Treat every tenant ID, branch ID, object ID, filter, export, and webhook as untrusted until authorized server-side.

## Required practices

- Enforce tenant and role authorization on the server for every data path.
- Use established identity standards/providers; do not invent credential cryptography.
- Apply least privilege, secure session handling, MFA for privileged users where supported, and auditable access.
- Validate inputs and state transitions; use safe database access and secure errors.
- Keep secrets out of code/logs and avoid storing card data.
- Minimize personal data; define retention, export/deletion, and incident processes for the confirmed jurisdiction.
- Log high-impact actions without logging secrets, card data, or unnecessary personal content.
- Review dependency, configuration, migration, and operational risks, not only application code.

## Review output

For a security review, report only evidence-backed findings with severity, affected path/flow, impact, and actionable remediation. Do not claim compliance or exploitability without evidence. Do not make production changes during review.
