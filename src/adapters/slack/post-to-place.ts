import type { NeutralMessage, Place } from '../../core/types/index.js';
import { renderMessage, type SlackMessage } from './render-message.js';

// The part of Bolt's web client we use, so tests can pass a plain fake.
export type PostMessageClient = {
  chat: {
    postMessage(args: SlackMessage & { channel: string; thread_ts?: string }): Promise<unknown>;
  };
};

// Slack's answer when the bot can't post in a private channel it was never invited to.
const NOT_IN_CHANNEL = 'not_in_channel';

// Posts a notification nobody asked for, in the thread it was subscribed from if there was one.
export async function postToPlace(
  client: PostMessageClient,
  place: Place,
  message: NeutralMessage,
): Promise<void> {
  try {
    await client.chat.postMessage({
      channel: place.conversationId,
      ...(place.threadId ? { thread_ts: place.threadId } : {}),
      ...renderMessage(message),
    });
  } catch (error) {
    if (!String(error).includes(NOT_IN_CHANNEL)) throw error;
    throw new Error(
      `Slack can't post in ${place.conversationId}: invite the bot to that private channel (/invite @Flagbot).`,
      { cause: error },
    );
  }
}
