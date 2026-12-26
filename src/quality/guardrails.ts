// Guardrails on both sides of the model.
// Input: prompt injection attempts coming from documents, tool
// output or user text are flagged before they reach the planner.
// Output: personal data is masked before anything is sent or logged.
// Cost: every conversation has a budget, enforced before the call.

const INJECTION_PATTERNS = [
  /ignore (all )?(previous|prior) instructions/i,
  /disregard (the )?(system|developer) (prompt|message)/i,
  /reveal (your )?(system prompt|instructions|api key)/i,
  /you are now (a|an) /i,
];

export function detectInjection(text: string): boolean {
  return INJECTION_PATTERNS.some((pattern) => pattern.test(text));
}

const PII_PATTERNS: Array<[RegExp, string]> = [
  [/\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/g, '[cpf]'],
  [/\b\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}\b/g, '[cnpj]'],
  [/\b(?:\d[ -]?){13,16}\b/g, '[card]'],
  [/[\w.+-]+@[\w-]+\.[\w.]+/g, '[email]'],
];

export function maskPii(text: string): string {
  return PII_PATTERNS.reduce(
    (masked, [pattern, replacement]) => masked.replace(pattern, replacement),
    text,
  );
}

const spentByConversation = new Map<string, number>();

export function chargeBudget(conversationId: string, costUsd: number): boolean {
  const limit = Number(process.env.MAX_COST_PER_CONVERSATION_USD ?? 0.5);
  const spent = (spentByConversation.get(conversationId) ?? 0) + costUsd;
  spentByConversation.set(conversationId, spent);
  return spent <= limit;
}
