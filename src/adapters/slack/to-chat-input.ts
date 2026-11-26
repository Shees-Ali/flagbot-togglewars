import type { ChatInput } from '../../core/types/index.js';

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
