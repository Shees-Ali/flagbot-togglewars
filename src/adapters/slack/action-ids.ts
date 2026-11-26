import type { ChatAction } from '../../core/types/index.js';

// Prefixed so our buttons can't be confused with any other app's actions.
const PREFIX = 'flagbot_';

// Matches every button action_id this adapter creates, for registering one Bolt listener.
export const BUTTON_ACTION_PATTERN = /^flagbot_(approve|reject)$/;

// approve becomes flagbot_approve, used as the button's action_id.
export function toActionId(name: ChatAction['name']): string {
  return `${PREFIX}${name}`;
}

// flagbot_approve becomes approve; null for a button that isn't ours.
export function fromActionId(actionId: string): ChatAction['name'] | null {
  if (!actionId.startsWith(PREFIX)) return null;
  const name = actionId.slice(PREFIX.length);
  return name === 'approve' || name === 'reject' ? name : null;
}
