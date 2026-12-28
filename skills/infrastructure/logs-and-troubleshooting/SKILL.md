---
name: logs-and-troubleshooting
description: Troubleshoot from logs and metrics: correlate timestamps, find the first error, separate cause from cascade and verify the fix. Use when a service errors, slows down or behaves unexpectedly in any environment.
---

# Logs And Troubleshooting

Category: infrastructure and environment operations. Part of the skills library in this repository; each
skill ships with an eval dataset in `evals/skills/infrastructure/logs-and-troubleshooting.json`.

## Workflow

1. Define the symptom precisely: what, since when, for whom, how often.
2. Read logs around the first occurrence, not only the latest error.
3. Correlate application, proxy and system logs by timestamp before concluding.
4. Form one hypothesis, test it with the smallest check, then fix or discard it.
5. After the fix, watch the same signals that showed the failure.

## Rules

- Never paste log lines containing tokens, passwords or personal data; mask them first.
- Do not restart a service as a substitute for reading its logs.
- Distinguish evidence from guesswork in the report.

## Output

Timeline of evidence, root cause, fix applied and the signals monitored to confirm recovery.
