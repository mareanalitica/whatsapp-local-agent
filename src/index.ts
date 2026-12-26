import Fastify from 'fastify';
import { assistantGraph } from './graph/index.js';
import { parseWebhook, sendWhatsApp } from './channels/evogo.js';
import { startConversationTrace, flushTraces } from './observability/langfuse.js';

const app = Fastify({ logger: true });

app.post('/webhook/evogo', async (request, reply) => {
  const message = parseWebhook(request.body);
  if (!message) return reply.status(200).send({ ignored: true });

  // Personal assistant: only the owner gets answers.
  if (message.from !== process.env.OWNER_WHATSAPP_NUMBER) {
    return reply.status(200).send({ ignored: true });
  }

  const trace = startConversationTrace(message.id, message.from);
  const result = await assistantGraph.invoke({
    conversationId: message.id,
    userMessage: message.text,
  });

  trace.score({
    name: 'critic-score',
    value: result.critic?.score ?? 0,
  });
  await sendWhatsApp(message.from, result.draftAnswer);
  await flushTraces();

  return reply.status(200).send({ ok: true });
});

app.get('/health', async () => ({ ok: true }));

await app.listen({ host: '0.0.0.0', port: Number(process.env.PORT ?? 3333) });
