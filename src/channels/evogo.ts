// EvoGo (Evolution Go) WhatsApp channel.
// Webhook in, reply out. Idempotency by message id: providers
// redeliver events, and a duplicate reply is the classic bug here.
const processed = new Set<string>();

export interface IncomingMessage {
  id: string;
  from: string;
  text: string;
}

export function parseWebhook(body: unknown): IncomingMessage | null {
  const event = body as {
    data?: { key?: { id?: string; remoteJid?: string }; message?: { conversation?: string } };
  };
  const id = event.data?.key?.id;
  const from = event.data?.key?.remoteJid?.replace('@s.whatsapp.net', '');
  const text = event.data?.message?.conversation;
  if (!id || !from || !text) return null;
  if (processed.has(id)) return null;
  processed.add(id);
  return { id, from, text };
}

export async function sendWhatsApp(to: string, text: string) {
  const base = process.env.EVOGO_BASE_URL ?? 'http://localhost:8080';
  const response = await fetch(`${base}/message/sendText/${process.env.EVOGO_INSTANCE}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      apikey: process.env.EVOGO_API_KEY ?? '',
    },
    body: JSON.stringify({ number: to, text }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`EvoGo send failed: ${response.status}`);
}
