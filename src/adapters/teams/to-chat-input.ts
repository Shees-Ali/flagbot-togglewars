import type { Actor, ChatInput, Place } from '../../core/types/index.js';
import { fromCardData } from './card-actions.js';

// The activity fields we read; the SDK's activities have these and more, so tests can pass plain objects.
export type TeamsAccount = { id: string; aadObjectId?: string; name?: string };

type ActivityBase = {
  from: TeamsAccount;
  conversation: { id: string };
  channelData?: { replyChain?: { id?: string } };
};

export type MessageActivity = ActivityBase & { text?: string };

export type CardActionActivity = ActivityBase & { value: { action: { data?: unknown } } };

// The SDK strips the mention already; this also catches a leftover <at> tag, @Flagbot or &nbsp;.
export function cleanText(text: string): string {
  return text
    .replace(/<at>[^<]*<\/at>/gi, ' ')
    .replace(/&nbsp;/gi, ' ')
    .trim()
    .replace(/^@\S+\s*/, '')
    .trim();
}

// "@Flagbot status checkout" becomes the text command "status checkout".
export function messageToChatInput(activity: MessageActivity): ChatInput {
  return {
    kind: 'text',
    actor: toActor(activity.from),
    place: toPlace(activity),
    text: cleanText(activity.text ?? ''),
  };
}

// A click on one of our buttons; null for any other card, which gets a short answer and nothing else.
export function cardActionToChatInput(activity: CardActionActivity): ChatInput | null {
  const action = fromCardData(activity.value.action.data);
  if (!action) return null;
  return { kind: 'action', actor: toActor(activity.from), place: toPlace(activity), action };
}

// aadObjectId is the same person in every chat and team; id changes per bot, so it is only the fallback.
function toActor(from: TeamsAccount): Actor {
  const userId = from.aadObjectId ?? from.id;
  return { platform: 'teams', userId, displayName: from.name ?? userId };
}

function toPlace(activity: ActivityBase): Place {
  const threadId = activity.channelData?.replyChain?.id;
  return {
    platform: 'teams',
    conversationId: activity.conversation.id,
    ...(threadId ? { threadId } : {}),
  };
}
