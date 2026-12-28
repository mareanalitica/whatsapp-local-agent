---
name: test-writing
description: Write focused automated tests for existing behavior, including edge cases and failure paths, following the project test conventions. Use when asked to add tests, raise coverage or reproduce a bug with a failing test.
---

# Test Writing

Category: code-quality (technology agnostic). Part of the skills library in this repository; each
skill ships with an eval dataset in `evals/skills/code-quality/test-writing.json`.

## Workflow

1. Find the existing test setup, naming and helpers before writing anything.
2. For a bug, write the failing test first and show it failing for the right reason.
3. Cover the happy path, boundary values, empty input and the main failure path.
4. Mock at system boundaries only; do not mock the unit under test.
5. Run the new tests and the surrounding suite; report real output.

## Rules

- Never weaken an assertion to make a test pass.
- Do not claim coverage numbers you did not measure.
- A test that cannot fail is not a test; avoid tautologies.

## Output

New test files or cases, the command used to run them, and the actual pass or fail output.
