---
name: security-review
description: Audit code and configuration for security issues: secrets, authentication, authorization, injection, unsafe dependencies and data exposure. Use when asked for a security check, hardening or before exposing a service.
---

# Security Review

Category: code-quality (technology agnostic). Part of the skills library in this repository; each
skill ships with an eval dataset in `evals/skills/code-quality/security-review.json`.

## Workflow

1. Search for committed secrets, tokens and credentials in code, config and history hints.
2. Trace user input to sinks: queries, shell, file paths, HTML output.
3. Verify authentication and per-resource authorization on every entry point.
4. Check dependency and base image versions against known advisories when tooling exists.
5. Report each issue with impact, evidence location and the smallest safe fix.

## Rules

- Never print a discovered secret value; report its location and type only.
- Do not test an exploit against a system you do not own.
- Recommend rotation for any exposed credential, not only removal.

## Output

Findings by severity with evidence locations, impact and remediation steps, secrets referenced by location only.
