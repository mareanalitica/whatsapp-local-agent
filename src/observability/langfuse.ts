// One trace per conversation, one span per graph node.
// Cost, tokens, latency and critic score land in Langfuse, so quality
// is measurable per model and per prompt version.
import { Langfuse } from 'langfuse';

export const langfuse = new Langfuse({
  publicKey: process.env.LANGFUSE_PUBLIC_KEY,
  secretKey: process.env.LANGFUSE_SECRET_KEY,
  baseUrl: process.env.LANGFUSE_BASE_URL ?? 'http://localhost:3000',
});

export function startConversationTrace(conversationId: string, userId: string) {
  return langfuse.trace({
    id: conversationId,
    name: 'whatsapp-assistant',
    userId,
    sessionId: conversationId,
  });
}

export async function flushTraces() {
  await langfuse.flushAsync();
}
