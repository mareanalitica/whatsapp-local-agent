# Skills library

Agent Skills (`SKILL.md` packages) organized by technology and by
project. Each skill ships with an eval dataset at the mirrored path
under `evals/skills/`: `skills/<category>/<name>/SKILL.md` pairs with
`evals/skills/<category>/<name>.json`.

| Folder | What lives there |
| --- | --- |
| `code-quality/` | Technology-agnostic development skills: review, tests, refactoring, security |
| `typescript-node/` | TypeScript and Node.js quality |
| `java/` | Java and Spring Boot quality |
| `python/` | Python quality |
| `go/` | Go quality |
| `infrastructure/` | Environment interaction: local diagnostics, SSH, deploy, logs |
| `projects/` | Skills scoped to one project, starting with this repository |

Validate the whole library and its eval datasets:

```bash
npm run eval:skills
```

See [docs/skills-and-evals.md](../docs/skills-and-evals.md) for the
eval format, the gate and how to add a skill.
