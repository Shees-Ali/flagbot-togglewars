import type { IAdaptiveCard } from '@microsoft/teams.cards';
import type { Core } from '../../core/create-core.js';
import { logFailure } from './log-failure.js';
import { messageToChatInput, type MessageActivity } from './to-chat-input.js';
import { failureCard, toMessageCard } from './to-teams-reply.js';

// The parts of the SDK's message context we use, so tests can pass plain fakes.
export type MessageArgs = {
  activity: MessageActivity;
  send: (card: IAdaptiveCard) => Promise<unknown>;
};

// Asks the core and sends its answer as a card; a real failure sends a generic error card, details go to the logs.
export async function handleMessage(core: Core, { activity, send }: MessageArgs): Promise<void> {
  let card: IAdaptiveCard;
  try {
    card = toMessageCard(await core.handleChat(messageToChatInput(activity)));
  } catch (error) {
    logFailure('message', error);
    card = failureCard();
  }
  await send(card);
}
