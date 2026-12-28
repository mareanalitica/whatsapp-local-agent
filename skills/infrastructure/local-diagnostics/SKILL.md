---
name: local-diagnostics
description: Diagnose a local development environment: runtime versions, ports, processes, disk, environment variables by name and failing commands. Use when a local setup, build or service does not start or behaves unexpectedly.
---

# Local Diagnostics

Category: infrastructure and environment operations. Part of the skills library in this repository; each
skill ships with an eval dataset in `evals/skills/infrastructure/local-diagnostics.json`.

## Workflow

1. Reproduce the failure and capture the exact error before changing anything.
2. Check versions of the runtime and tools against what the project declares.
3. Check port conflicts, running processes, disk space and file permissions.
4. List required environment variables by name and presence, never by value.
5. Change one thing at a time and re-run the failing command after each change.

## Rules

- Never print secret values while inspecting environment or config.
- Do not delete data directories as a first resort; rename or back up first.
- Report what was ruled out, not only what fixed it.

## Output

Root cause, evidence collected, fix applied and the verification command with its output.
