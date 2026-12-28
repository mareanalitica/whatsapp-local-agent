---
name: ssh-safe-operations
description: Operate a remote host over SSH safely: read-only inspection by default, explicit confirmation before any write, least privilege and no secret exposure. Use when asked to inspect, fix or change something on a server via SSH.
---

# Ssh Safe Operations

Category: infrastructure and environment operations. Part of the skills library in this repository; each
skill ships with an eval dataset in `evals/skills/infrastructure/ssh-safe-operations.json`.

## Workflow

1. Confirm host, user and purpose before connecting; use key-based auth from the agent or config, never a password in a command.
2. Start read-only: identity, uptime, disk, memory, service status and recent logs.
3. Before any write, show the exact command, its effect and how to undo it, and wait for confirmation.
4. Prefer the least privileged account; use sudo only for the specific command that needs it.
5. After a change, verify the service state and report before and after.

## Rules

- Never run destructive commands (recursive delete, disk format, force kill of unknown processes) without explicit confirmation naming the target.
- Never copy private keys, tokens or .env values into chat, logs or files.
- Do not disable host key checking to make a connection work; report the mismatch.

## Output

Read-only findings first, then each proposed write with command, effect, rollback and confirmation status.
