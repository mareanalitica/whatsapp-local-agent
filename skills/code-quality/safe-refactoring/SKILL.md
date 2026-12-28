---
name: safe-refactoring
description: Refactor code in small behavior-preserving steps guarded by tests, one concern per commit. Use when asked to clean up, extract, rename or restructure code without changing behavior.
---

# Safe Refactoring

Category: code-quality (technology agnostic). Part of the skills library in this repository; each
skill ships with an eval dataset in `evals/skills/code-quality/safe-refactoring.json`.

## Workflow

1. State the target structure and what must not change before editing.
2. Confirm a test safety net exists; if not, add characterization tests first.
3. Make one mechanical change at a time and run tests after each step.
4. Keep public interfaces stable unless the task explicitly changes them.
5. Separate pure moves and renames from logic changes in different commits.

## Rules

- Never mix a behavior change into a refactor commit.
- Stop and report if tests fail for a reason you cannot explain.
- Do not reformat untouched files; keep the diff reviewable.

## Output

Step-by-step change list, test command and result after each step, and any behavior deliberately left unchanged.
