// Conversation memory with rolling summary. Raw turns are kept for
// the current session; older turns fold into a summary so the
// prompt stays bounded no matter how long the chat runs.
export interface Turn {
  role: 'user' | 'assistant';
  text: string;
  at: string;
}

interface Conversation {
  summary: string;
  turns: Turn[];
}

const conversations = new Map<string, Conversation>();
const MAX_TURNS = 12;

export function getConversation(id: string): Conversation {
  if (!conversations.has(id)) conversations.set(id, { summary: '', turns: [] });
  return conversations.get(id)!;
}

export function addTurn(id: string, turn: Turn) {
  const conversation = getConversation(id);
  conversation.turns.push(turn);
  if (conversation.turns.length > MAX_TURNS) {
    const dropped = conversation.turns.splice(0, conversation.turns.length - MAX_TURNS);
    const folded = dropped.map((t) => `${t.role}: ${t.text}`).join('\n');
    conversation.summary = [conversation.summary, folded].filter(Boolean).join('\n');
  }
}

export function memoryContext(id: string): string {
  const conversation = getConversation(id);
  const recent = conversation.turns.map((t) => `${t.role}: ${t.text}`).join('\n');
  return [conversation.summary, recent].filter(Boolean).join('\n');
}
