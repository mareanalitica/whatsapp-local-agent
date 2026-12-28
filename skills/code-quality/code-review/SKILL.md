---
name: code-review
description: Review a diff for correctness, security and maintainability, reporting findings by severity with file and line references. Use when asked to review code, a pull request or a patch before merge.
---

# Code Review

Category: code-quality (technology agnostic). Part of the skills library in this repository; each
skill ships with an eval dataset in `evals/skills/code-quality/code-review.json`.

## Workflow

1. Read the diff and the surrounding code it touches, not only the changed lines.
2. Check correctness first: edge cases, error paths, concurrency, data loss.
3. Check security: input validation, authz, secrets in code or logs, injection.
4. Check tests: does the change ship with a test that would fail without it.
5. Report findings ordered by severity, each with file, line, impact and a concrete fix.
6. Say explicitly when an area was checked and found clean.

## Rules

- Never approve code you did not read.
- Do not invent line numbers or behavior; quote what the code does.
- Style comments never outrank a correctness or security finding.

## Output

Findings list grouped by severity (blocker, major, minor), each with location and suggested fix, plus a short verdict.
