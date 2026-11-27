import type { ChatInput } from '../../core/types/index.js';
import { fromActionId } from './action-ids.js';

// The slash command fields we read; Bolt's SlashCommand has these and more.
export type SlashCommandPayload = {
  user_id: string;
  user_name: string;
  channel_id: string;
  text: string;
};

// Slack has already removed /flag, so text is e.g. 'status checkout'. Slash commands never run in a thread.
export function commandToChatInput(command: SlashCommandPayload): ChatInput {
  return {
    kind: 'text',
    actor: { platform: 'slack', userId: command.user_id, displayName: command.user_name },
    place: { platform: 'slack', conversationId: command.channel_id },
    text: command.text,
  };
}

// The click fields we read; Bolt's BlockAction has these and more. name is set only in the Home tab.
export type ButtonClickBody = {
  user: { id: string; name?: string; username: string };
  channel?: { id: string };
  // ts is always sent; thread_ts only when the request was posted in a thread.
  message?: { ts: string; thread_ts?: string };
};

export type ClickedButton = { action_id: string; value?: string };

// A click on one of our buttons; null for anything else, which is acked and ignored.
export function buttonToChatInput(body: ButtonClickBody, button: ClickedButton): ChatInput | null {
  const name = fromActionId(button.action_id);
  if (!name || !button.value || !body.channel) return null;
  const threadId = body.message?.thread_ts;
  return {
    kind: 'action',
    // username, like user_name on /flag, so the same person reads the same in every message.
    actor: {
      platform: 'slack',
      userId: body.user.id,
      displayName: body.user.name ?? body.user.username,
    },
    place: {
      platform: 'slack',
      conversationId: body.channel.id,
      ...(threadId ? { threadId } : {}),
    },
    action: { name, approvalId: button.value },
  };
}
