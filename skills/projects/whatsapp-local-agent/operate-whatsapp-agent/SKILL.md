---
name: operate-whatsapp-agent
description: Operate this repository: run the LangGraph WhatsApp assistant locally, run its evals, read Langfuse traces and deploy with scripts/run.sh. Use when working on the whatsapp-local-agent project itself, its graph, tools, RAG or deployment.
---

# Operate Whatsapp Agent

Category: projects/whatsapp-local-agent. Part of the skills library in this repository; the
eval dataset lives in `evals/skills/projects/whatsapp-local-agent/operate-whatsapp-agent.json`.

## Workflow

1. Read README.md and docs/skills-and-evals.md before changing behavior.
2. Run npm run typecheck and npm run eval:skills after changes; run npm run eval only with provider keys configured.
3. Keep secrets in Vault; .env holds configuration and fingerprints, never values to share.
4. Treat webhook handling as idempotent: a redelivered event must never send a duplicate reply.
5. Check the critic score and trace in Langfuse before claiming a quality improvement.

## Rules

- Never commit .env, .vault or any secret value.
- Do not claim an eval score that was not executed.
- RAG, memory and guardrail modules are not all wired into the WhatsApp graph; say so when describing the system.

## Output

What changed, which checks ran with real output, and what remains unverified.
