---
name: typescript-node-quality
description: TypeScript and Node.js quality: strict typing, runtime validation at boundaries, async error handling and tests with the project runner. Use when writing or reviewing TypeScript or Node.js code, APIs, workers or CLIs.
---

# Typescript Node Quality

Category: typescript-node. Part of the skills library in this repository; the
eval dataset lives in `evals/skills/typescript-node/typescript-node-quality.json`.

## Workflow

1. Check tsconfig strictness and fix type errors at the source, never with blanket any or ts-ignore without a stated reason.
2. Validate external input at the boundary with a schema (for example Zod) and type the parsed result.
3. Handle every promise: await, return or attach a catch; no floating promises in request paths.
4. Keep secrets in environment or a secret manager, referenced by name, never literals in code.
5. Run typecheck, tests and build; report the real output.

## Rules

- Never silence the compiler to make a change pass.
- Do not add a dependency when the standard library or an existing dependency covers it.
- Blocking synchronous IO does not belong in a request handler.

## Output

Changes with typecheck, test and build commands and their actual results.
