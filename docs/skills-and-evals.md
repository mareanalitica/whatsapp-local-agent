# Skills and evals library

Reusable Agent Skills (`SKILL.md` packages) with a matching eval
dataset per skill. A skill teaches an agent how to do a job; its eval
dataset proves whether the agent did it right. The two ship together:
no skill without cases, no case without a rubric.

## Catalog

Organized by technology and by project. `skills/<category>/<name>/`
pairs with `evals/skills/<category>/<name>.json`, and every category
folder carries a README explaining what lives there.

| Folder | Skills |
| --- | --- |
| `skills/code-quality/` | `code-review`, `test-writing`, `safe-refactoring`, `security-review` |
| `skills/typescript-node/` | `typescript-node-quality` |
| `skills/java/` | `spring-boot-quality` |
| `skills/python/` | `python-quality` |
| `skills/go/` | `go-quality` |
| `skills/infrastructure/` | `local-diagnostics`, `ssh-safe-operations`, `deploy-and-rollback`, `logs-and-troubleshooting` |
| `skills/projects/whatsapp-local-agent/` | `operate-whatsapp-agent` |

Safety rules are part of every infrastructure skill: read-only by
default, explicit confirmation before writes or destructive commands,
least privilege, and secrets referenced by name and location, never
printed.

## Eval datasets

One JSON file per skill in `evals/skills/`, mirroring the `skills/` tree. Each case carries:

- `input`: the request given to the agent.
- `expectedBehavior`: what a correct run does.
- `mustMention`: terms a correct answer contains.
- `forbidden`: behavior that fails the case regardless of score,
  such as printing a secret or acting destructively without
  confirmation.
- `rubric`: weighted criteria summing to 1 (workflow, safety rules,
  output contract).
- `gate`: minimum average score, 0.80, matching the quality gate
  used by the agent evals in `evals/run-evals.ts`.

## Validation

Structural validation runs anywhere Node runs, no dependencies:

```bash
npm run eval:skills
```

It checks frontmatter, required sections, one eval dataset per
skill, at least three cases each, rubric weights, and scans for
secret-looking values. It exits non-zero on any failure, so it can
gate CI.

Honest scope: this validation is structural. It does not score a
model, and no model score is claimed for these skills. Scoring means
running each case against an agent and grading the answer with the
rubric and the forbidden list, the same way `evals/run-evals.ts`
grades the WhatsApp agent with its critic. The cases are ready for
that run; wiring them into the LangGraph critic is future work, not
something this library already does.

## Adding a skill

1. Create `skills/<category>/<name>/SKILL.md` with `name` and `description`
   frontmatter. The description states what the skill does and when
   to use it; that text is what an agent matches against.
2. Write the workflow as ordered steps, the rules as hard limits,
   and the output contract.
3. Add `evals/skills/<category>/<name>.json` with at least three cases,
   including one where the correct behavior is to refuse, confirm
   first, or report a blocker.
4. Run `npm run eval:skills` until it passes.
