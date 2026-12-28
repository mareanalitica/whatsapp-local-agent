---
name: python-quality
description: Python quality: typing, virtual environments, pytest, linting and safe dependency handling. Use when writing or reviewing Python services, scripts, data jobs or automation.
---

# Python Quality

Category: python. Part of the skills library in this repository; the
eval dataset lives in `evals/skills/python/python-quality.json`.

## Workflow

1. Work inside the project virtual environment and pin dependencies in the project file, not globally.
2. Type public functions and run the project type checker when configured.
3. Write pytest tests for behavior and failure paths; fixtures over copy-pasted setup.
4. Handle errors explicitly; bare except and silent pass hide production failures.
5. Run lint, type check and tests with the project tooling and report real output.

## Rules

- Never install packages globally to make a script run.
- Do not use mutable default arguments or eval on external input.
- Secrets come from environment or a secret manager, never literals.

## Output

Changes with lint, type check and test commands and their actual results.
