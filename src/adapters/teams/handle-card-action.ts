import type { IAdaptiveCard } from '@microsoft/teams.cards';
import type { Core } from '../../core/create-core.js';
import { logFailure } from './log-failure.js';
import { cardActionToChatInput, type CardActionActivity } from './to-chat-input.js';
import {
  clickerNote,
  failureNote,
  toCardActionResponse,
  type CardActionResponse,
} from './to-teams-reply.js';

// The parts of the SDK's card.action context we use, so tests can pass plain fakes.
export type CardActionArgs = {
  activity: CardActionActivity;
  // Edits the message that holds the clicked card, so everyone in the chat sees the result.
  replaceCardForEveryone: (card: IAdaptiveCard) => Promise<unknown>;
};

// Teams waits for this answer, so the core's reply goes back as the invoke response.
export async function handleCardAction(
  core: Core,
  { activity, replaceCardForEveryone }: CardActionArgs,
): Promise<CardActionResponse> {
  const input = cardActionToChatInput(activity);
  if (!input) return clickerNote({ title: 'This button does not belong to Flagbot' });
  let response: CardActionResponse;
  try {
    response = toCardActionResponse(await core.handleChat(input));
  } catch (error) {
    logFailure('card click', error);
    return failureNote();
  }
  if (response.type === 'application/vnd.microsoft.card.adaptive') {
    await replaceForEveryone(replaceCardForEveryone, response.value);
  }
  return response;
}

// The invoke response alone changes the card only for the clicker; a failed edit still leaves them the answer.
async function replaceForEveryone(
  replace: CardActionArgs['replaceCardForEveryone'],
  card: IAdaptiveCard,
): Promise<void> {
  try {
    await replace(card);
  } catch (error) {
    logFailure('card update for everyone', error);
  }
}
