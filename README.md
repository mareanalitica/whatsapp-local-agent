# WhatsApp AI Assistant with LangGraph and Langfuse

A personal AI assistant on WhatsApp, built as a reference implementation of LLM engineering with output quality enforced by architecture, not by prompt luck.

## What this project demonstrates

- **Agent orchestration with LangGraph**: a state graph with router, planner, tool, critic and responder nodes. No giant prompt.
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

## Architecture

```
WhatsApp -> EvoGo -> webhook -> idempotency check
  -> LangGraph: router -> planner -> tool -> critic -> responder
  -> Langfuse: trace per conversation, span per node, critic score
  -> reply -> EvoGo -> WhatsApp
```

Graph nodes:

- `router` classifies intent and decides whether a tool is needed.
- `planner` picks a registered tool and builds its arguments.
- `tool` executes the tool through its API, with timeout and response validation.
- `critic` scores the draft answer: did it answer the question, did it use the tool data, is the tone right. Low score loops back for correction, with a bounded number of attempts.
- `responder` formats the final message for WhatsApp and sends it.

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

## Running locally

```bash
cp .env.example .env   # fill in your keys, never commit .env
docker compose up -d   # Langfuse self-hosted + Ollama
npm install
npm run dev
```

Then point your EvoGo instance webhook to `POST /webhook/evogo` and send yourself a WhatsApp message. Open the Langfuse UI at `http://localhost:3000` to see the trace.

## Architecture decisions

- **One trace per conversation, one span per node.** A single global trace mixes everything and makes cost attribution impossible.
- **Idempotency on the webhook.** WhatsApp providers redeliver events. The message id is the deduplication key.
- **Bounded everything.** Timeout and max attempts on every node and tool call. Nothing runs forever.
- **Secrets only through environment variables.** `.env.example` documents names, never values.
- **Provider interface, not provider lock-in.** Swapping OpenAI for a local Ollama model is a config change, and the eval suite proves quality did not drop.

## Out of scope for this version

Audio and image messages, long-term memory across conversations, and production deployment. This is a runnable reference example, local or on a test VPS.

## License

MIT
