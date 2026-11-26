import type { RespondArguments } from '@slack/bolt';
import type { Reply } from '../../core/types/index.js';
import { renderMessage } from './render-message.js';

// private shows as "Only visible to you"; replacing edits the clicked message and keeps who can see it.
export function toSlackResponse(reply: Reply): RespondArguments {
  const message = renderMessage(reply.message);
  if (reply.replaceOriginal) return { ...message, replace_original: true };
  return {
    ...message,
    response_type: reply.visibility === 'private' ? 'ephemeral' : 'in_channel',
    replace_original: false,
  };
}

// Shown when the core throws (e.g. Flagsmith is down); the details go to the bot logs, not to chat.
export function failureResponse(): RespondArguments {
  return toSlackResponse({
    visibility: 'private',
    replaceOriginal: false,
    message: {
      tone: 'danger',
      title: "Flagbot couldn't finish that",
      text: 'Something went wrong on our side. Check the bot logs.',
      fields: [],
      buttons: [],
    },
  });
}
