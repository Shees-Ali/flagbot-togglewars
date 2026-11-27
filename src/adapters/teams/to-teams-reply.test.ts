import { describe, expect, it } from 'vitest';
import type { Reply } from '../../core/types/index.js';
import { failureCard, failureNote, toCardActionResponse, toMessageCard } from './to-teams-reply.js';

// A reply with a fixed message; tests change only visibility, replaceOriginal and text.
function reply(visibility: Reply['visibility'], replaceOriginal: boolean, text?: string): Reply {
  return {
    visibility,
    replaceOriginal,
    message: { tone: 'info', title: 'Hi', ...(text ? { text } : {}), fields: [], buttons: [] },
  };
}

describe('toMessageCard', () => {
  it('sends private and channel replies the same way, since Teams has no private replies', () => {
    expect(toMessageCard(reply('private', false))).toEqual(toMessageCard(reply('channel', false)));
    expect(toMessageCard(reply('private', false)).fallbackText).toBe('Hi');
  });
});

describe('toCardActionResponse', () => {
  it('answers a replacing reply with a card that takes the place of the clicked one', () => {
    expect(toCardActionResponse(reply('channel', true))).toMatchObject({
      statusCode: 200,
      type: 'application/vnd.microsoft.card.adaptive',
      value: { type: 'AdaptiveCard', fallbackText: 'Hi' },
    });
  });

  it('answers anything else with a note only the clicker sees, leaving the card alone', () => {
    expect(toCardActionResponse(reply('private', false, 'You asked for this'))).toEqual({
      statusCode: 200,
      type: 'application/vnd.microsoft.activity.message',
      value: 'Hi. You asked for this',
    });
  });
});

describe('failures', () => {
  it('use the same generic wording as Slack', () => {
    expect(failureCard().fallbackText).toBe("Flagbot couldn't finish that");
    expect(failureNote()).toMatchObject({
      type: 'application/vnd.microsoft.activity.message',
      value: expect.stringContaining("Flagbot couldn't finish that"),
    });
  });
});
