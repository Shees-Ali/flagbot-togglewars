import type { ChatAction } from '../../core/types/index.js';

// Every Flagbot button uses this Action.Execute verb.
export const CARD_VERB = 'flagbot';

// What an Approve or Reject button carries; the flagbot key tells our clicks apart from any other card's.
export type CardActionData = { flagbot: ChatAction['name']; approvalId: string };

export function toCardData(action: ChatAction): CardActionData {
  return { flagbot: action.name, approvalId: action.approvalId };
}

// Reads a click's data back; null for a card that isn't ours or data that is missing a part.
export function fromCardData(data: unknown): ChatAction | null {
  if (typeof data !== 'object' || data === null) return null;
  const { flagbot, approvalId } = data as Record<string, unknown>;
  if (flagbot !== 'approve' && flagbot !== 'reject') return null;
  if (typeof approvalId !== 'string' || approvalId === '') return null;
  return { name: flagbot, approvalId };
}
