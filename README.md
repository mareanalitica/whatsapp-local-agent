# WhatsApp AI Assistant with LangGraph and Langfuse

A personal AI assistant on WhatsApp, built as a reference implementation of LLM engineering with output quality enforced by architecture, not by prompt luck.

## What this project demonstrates

- **Agent orchestration with LangGraph**: a state graph with router, tool, draft and critic nodes. No giant prompt.
- **Multi-model providers behind one interface**: OpenAI as primary, Ollama for local development, automatic fallback. A cheap model classifies, a strong model answers.
- **Output quality by design**: structured outputs validated with Zod schemas, a critic node that scores every answer before it is sent and sends it back for correction when the score is low, input and output guardrails, versioned prompts in Langfuse, and evals running in CI.
- **Observability with Langfuse**: one trace per conversation, one span per graph node, with cost, tokens, latency and critic score recorded.
- **Custom tools through an API**: tools are registered in a config file with endpoint and schema. The agent can only call registered, permitted tools.
- **WhatsApp channel via EvoGo** (Evolution Go), with webhook idempotency so a redelivered event never produces a duplicate reply.
- **RAG with citations**: structure-aware chunking, swappable embeddings, pgvector hybrid search (vector plus keyword, reciprocal rank fusion), and grounded answers that cite sources or refuse when the documents do not cover the question.
- **RAG and agent evals**: datasets covering retrieval, faithfulness and refusal, scores in Langfuse, and a CI quality gate.
- **MCP server**: the same registered tools serve the LangGraph agent and any MCP client.
- **Memory and human-in-the-loop**: rolling conversation summary, and sensitive actions pause for owner confirmation on WhatsApp.
- **Guardrails**: prompt injection detection, PII masking, and a per-conversation cost budget.
- **Skills and evals library**: 13 Agent Skills organized by technology and project, each with an eval dataset and rubric, structurally validated in one command.

## Architecture

```
WhatsApp -> EvoGo -> webhook -> idempotency check
  -> LangGraph: router -> tool -> draft -> critic
  -> Langfuse: trace per conversation, critic score
  -> reply -> EvoGo -> WhatsApp
```

Graph nodes:

- `router` classifies intent and picks a registered tool when one is needed.
- `tool` executes the tool through its API, with a timeout.
- `draft` writes the answer with the strong model, using the tool data.
- `critic` scores the draft answer: did it answer the question, did it use the tool data, is the tone right. Low score loops back to `draft` for correction, with a bounded number of attempts.

## Quality gates

- Every structured model output is validated against a Zod schema. On failure, the model retries with the validation error in the prompt.
- The critic score is stored in Langfuse, so quality is measurable over time, per model and per prompt version.
- Prompts are versioned in Langfuse, not hardcoded strings.
- The eval dataset in `evals/` runs in CI. A prompt change that lowers the score does not merge.

## RAG

```bash
npm run ingest -- docs/example-knowledge.md
npm run eval:rag
```

Documents are chunked by structure, embedded with OpenAI or a local Ollama model, and stored in pgvector. Retrieval fuses vector similarity with full-text keyword search, so exact names and codes are not blurred by embeddings. Answers cite their sources, and questions outside the documents get an honest refusal instead of a hallucination.

## Model comparison

Same eval dataset, run per provider. Fill this table from Langfuse scores after each run.

| Provider | Model | Eval score | Avg latency | Cost per conversation |
| --- | --- | --- | --- | --- |
| OpenAI | gpt-4o | | | |
| OpenAI | gpt-4o-mini | | | |
| Ollama | gemma:2b | | | |

## Custom tools

Register a tool in `tools.config.json`:

```json
{
  "name": "get_agenda",
  "description": "Returns today's agenda for the owner",
  "endpoint": "http://localhost:4000/tools/agenda",
  "method": "GET",
  "inputSchema": { "type": "object", "properties": {} }
}
```

Two example tools ship with a mock server, so the project runs end to end without any real system behind it.

## Running it: one bash script, local or VPS

Local, same stack as the VPS:

```bash
bash scripts/run.sh local
```

On a VPS, with DNS for the subdomains below pointing at the server:

```bash
bash scripts/run.sh vps --domain example.com --email you@example.com
```

The script creates `.env` when missing, generates every infrastructure
secret, initializes HashiCorp Vault, stores the secrets there, writes
only their SHA-256 fingerprints into `.env`, renders the Traefik routes,
builds the app image and starts everything. Secrets you type into
`.env` once, such as `OPENAI_API_KEY`, are moved into Vault on that run
and scrubbed from the file. The app reads its secrets from Vault with
AppRole at startup and verifies each one against its `.env` fingerprint.
A hash proves a value matches, it cannot recover it.

Standard subdomains, local mode uses the same names on `localhost:8080`:

| Subdomain | Service |
| --- | --- |
| `auth` | Keycloak login and admin console |
| `app` | Langfuse UI, group protected |
| `api` | Assistant API and EvoGo webhook |
| `n8n` | n8n editor, group protected |
| `webhook` | n8n webhooks |
| `evogo` | Evolution Go, group protected |
| `clickhouse` | ClickHouse, group protected |
| `secret` | Vault UI, group protected |

Internal UIs sit behind the Keycloak RBAC module: one realm per
business, one group per department, Traefik and oauth2-proxy checking
the group before the request reaches the system. The accounting
template, matrix and adaptation guide live in
[docs/keycloak-rbac.md](docs/keycloak-rbac.md). First login is user
`admin` in the `empresa` realm, temporary password
`KEYCLOAK_REALM_ADMIN_PASSWORD` in Vault.

The Vault unseal key and root token land in `.vault/init.json`:
back that file up offline and never commit it. On the VPS, Traefik
gets Lets Encrypt certificates for every subdomain.

First run checklist: open `auth`, change the admin password and create
people in their department groups. Open `app`, create the Langfuse
user and project, put its keys in `.env` and rerun the script. Pair
WhatsApp in `evogo` and point its webhook to `api` at
`POST /webhook/evogo`.

Other commands: `bash scripts/run.sh status`, `logs`, `down`, `check`.

## Jenkins build

`Jenkinsfile` is the own-build pipeline: validate the script and
compose file, typecheck, compile, record secret fingerprints as a
build artifact (hashes only, never values), build the Docker image
tagged by build number and commit, optionally push it, and deploy
through the same `scripts/run.sh` after a manual approval. The agent
needs Docker with Compose v2 and Node 22.

## Skills and evals library

Reusable Agent Skills with a matching eval dataset per skill,
organized by technology and project under `skills/` and mirrored in
`evals/skills/`: code quality, TypeScript/Node, Java, Python, Go,
infrastructure and SSH operations, and operating this project
itself. Each case carries expected behavior, forbidden behavior and
a weighted rubric with a 0.80 gate.

```bash
npm run eval:skills
```

That command validates the library structure and eval datasets. It
does not score a model; the cases are ready to run against an agent,
and no model score is claimed until that run happens. Catalog and
format: [docs/skills-and-evals.md](docs/skills-and-evals.md), index
in [skills/README.md](skills/README.md).

## Architecture decisions

- **One trace per conversation, one span per node.** A single global trace mixes everything and makes cost attribution impossible.
- **Idempotency on the webhook.** WhatsApp providers redeliver events. The message id is the deduplication key.
- **Bounded everything.** Timeout and max attempts on every node and tool call. Nothing runs forever.
- **Secrets live in Vault.** `.env` holds configuration and SHA-256 fingerprints, the image holds no secret, and the model never sees a key: keys stay in the backend and travel only in API headers.
- **Provider interface, not provider lock-in.** Swapping OpenAI for a local Ollama model is a config change, and the eval suite proves quality did not drop.

## Out of scope for this version

Audio and image messages, long-term memory across conversations, and production deployment. This is a runnable reference example, local or on a test VPS.

## License

MIT
