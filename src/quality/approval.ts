// Human-in-the-loop: sensitive actions never execute straight from
// a model decision. The graph pauses, the owner confirms on
// WhatsApp, and only then the action runs. Confirmations expire.
export interface PendingApproval {
  id: string;
  action: string;
  description: string;
  expiresAt: number;
}

const pending = new Map<string, PendingApproval>();
const TTL_MS = 10 * 60 * 1000;

const SENSITIVE = ['send_message_to_third_party', 'charge', 'refund', 'delete'];

export function needsApproval(action: string): boolean {
  return SENSITIVE.includes(action);
}

export function requestApproval(action: string, description: string): PendingApproval {
  const approval: PendingApproval = {
    id: Math.random().toString(36).slice(2, 8),
    action,
    description,
    expiresAt: Date.now() + TTL_MS,
  };
  pending.set(approval.id, approval);
  return approval;
}

export function resolveApproval(id: string, approved: boolean): PendingApproval | null {
  const approval = pending.get(id);
  pending.delete(id);
  if (!approval || approval.expiresAt < Date.now() || !approved) return null;
  return approval;
}

export function approvalPrompt(approval: PendingApproval): string {
  return `Confirm this action? ${approval.description}\nReply YES ${approval.id} to execute, or ignore to cancel.`;
}
