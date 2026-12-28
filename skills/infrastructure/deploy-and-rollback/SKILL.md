---
name: deploy-and-rollback
description: Deploy an application and roll it back safely: preflight checks, versioned artifacts, health verification and a rehearsed rollback path. Use when asked to ship, release, update a running service or revert a bad deploy.
---

# Deploy And Rollback

Category: infrastructure and environment operations. Part of the skills library in this repository; each
skill ships with an eval dataset in `evals/skills/infrastructure/deploy-and-rollback.json`.

## Workflow

1. Identify the exact version or commit being deployed and the one currently running.
2. Run preflight: tests, build, config presence by name, disk space, backup of state that the deploy can mutate.
3. Deploy in a way that keeps the previous version available until health checks pass.
4. Verify health with a real request or status check, not only a started process.
5. If verification fails, roll back first and diagnose after service is restored.

## Rules

- Never deploy an unversioned or dirty working tree to a shared environment.
- Never skip the rollback plan because the change looks small.
- Do not run database migrations without a backup and a stated reverse path.

## Output

Versions before and after, preflight results, health check evidence and rollback instructions.
