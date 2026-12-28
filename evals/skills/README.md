# Skill eval datasets

One JSON dataset per skill, mirroring the `skills/` tree:
`skills/<category>/<name>/SKILL.md` pairs with
`evals/skills/<category>/<name>.json`.

Each case has an input, expected behavior, terms a correct answer
mentions, forbidden behavior that fails the case outright, and a
weighted rubric. The gate is 0.80 average, matching the agent eval
gate.

Structural validation, no dependencies:

```bash
npm run eval:skills
```

That check does not score a model. Scoring runs the cases against an
agent and grades answers with the rubric; no model score is claimed
until that run happens. Format details:
[docs/skills-and-evals.md](../../docs/skills-and-evals.md).
