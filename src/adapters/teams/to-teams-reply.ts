import type { IAdaptiveCard } from '@microsoft/teams.cards';
import type { NeutralMessage, Reply } from '../../core/types/index.js';
import { renderCard } from './render-card.js';

// The two click answers we use, in the shape the SDK's adaptiveCard/action response expects.
export type CardActionResponse =
  | { statusCode: 200; type: 'application/vnd.microsoft.card.adaptive'; value: IAdaptiveCard }
  | { statusCode: 200; type: 'application/vnd.microsoft.activity.message'; value: string };

// Teams has no private messages in chats or channels, so a private reply is sent like any other.
export function toMessageCard(reply: Reply): IAdaptiveCard {
  return renderCard(reply.message);
}

// Replacing shows the new card in place of the clicked one; anything else is a note only the clicker sees.
export function toCardActionResponse(reply: Reply): CardActionResponse {
  if (reply.replaceOriginal) {
    return {
      statusCode: 200,
      type: 'application/vnd.microsoft.card.adaptive',
      value: renderCard(reply.message),
    };
  }
  return clickerNote(reply.message);
}

// A short text answer to a click, shown only to the person who clicked; the card stays as it was.
export function clickerNote(message: Pick<NeutralMessage, 'title' | 'text'>): CardActionResponse {
  const value = message.text ? `${message.title}. ${message.text}` : message.title;
  return { statusCode: 200, type: 'application/vnd.microsoft.activity.message', value };
}

// Shown when the core throws (e.g. Flagsmith is down); the details go to the bot logs, not to chat.
const FAILURE: NeutralMessage = {
  tone: 'danger',
  title: "Flagbot couldn't finish that",
  text: 'Something went wrong on our side. Check the bot logs.',
  fields: [],
  buttons: [],
};

export function failureCard(): IAdaptiveCard {
  return renderCard(FAILURE);
}

export function failureNote(): CardActionResponse {
  return clickerNote(FAILURE);
}
