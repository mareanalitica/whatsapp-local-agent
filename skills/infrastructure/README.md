# Infrastructure and environment skills

Interacting with the environments code runs in, local or over SSH.
Safety is the shared contract: read-only by default, explicit
confirmation before any write or destructive command, least
privilege, secrets referenced by name and location, never printed.

- `local-diagnostics`: runtime, ports, processes, config presence.
- `ssh-safe-operations`: safe remote inspection and change.
- `deploy-and-rollback`: versioned deploy, health check, rollback.
- `logs-and-troubleshooting`: timeline from logs, verified fix.

Eval datasets: `evals/skills/infrastructure/`. Run
`npm run eval:skills` from the repository root.
