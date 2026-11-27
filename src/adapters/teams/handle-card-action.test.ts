import { afterEach, describe, expect, it, vi } from 'vitest';
import type { IAdaptiveCard } from '@microsoft/teams.cards';
import type { Core } from '../../core/create-core.js';
import type { Reply } from '../../core/types/index.js';
import { handleCardAction } from './handle-card-action.js';

const base = {
  from: { id: '29:y', aadObjectId: 'aad-2', name: 'Bo' },
  conversation: { id: 'c1' },
};
const approveClick = {
  ...base,
  value: { action: { data: { flagbot: 'approve', approvalId: 'a1' } } },
};

const approved: Reply = {
  visibility: 'channel',
  replaceOriginal: true,
  message: { tone: 'success', title: 'checkout turned on in production', fields: [], buttons: [] },
};

const refused: Reply = {
  visibility: 'private',
  replaceOriginal: false,
  message: {
    tone: 'warning',
    title: 'You cannot approve your own request',
    fields: [],
    buttons: [],
  },
};

// A core whose handleChat runs the given function, with every call recorded.
function fakeCore(handleChat: Core['handleChat']): Core {
  return { handleChat: vi.fn(handleChat), handleFlagChanged: vi.fn(async () => {}) };
}

// Records the cards the handler asks to show to everyone.
function replacer() {
  const cards: IAdaptiveCard[] = [];
  return { cards, replaceCardForEveryone: async (card: IAdaptiveCard) => cards.push(card) };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('handleCardAction', () => {
  it('sends the click to the core and replaces the card for the clicker and everyone', async () => {
    const core = fakeCore(async () => approved);
    const { cards, replaceCardForEveryone } = replacer();
    const response = await handleCardAction(core, {
      activity: approveClick,
      replaceCardForEveryone,
    });
    expect(core.handleChat).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'action', action: { name: 'approve', approvalId: 'a1' } }),
    );
    expect(response).toMatchObject({
      type: 'application/vnd.microsoft.card.adaptive',
      value: { fallbackText: 'checkout turned on in production' },
    });
    expect(cards[0]?.fallbackText).toBe('checkout turned on in production');
  });

  it('shows a refusal to the clicker only and leaves the card alone', async () => {
    const core = fakeCore(async () => refused);
    const { cards, replaceCardForEveryone } = replacer();
    const response = await handleCardAction(core, {
      activity: approveClick,
      replaceCardForEveryone,
    });
    expect(response).toEqual({
      statusCode: 200,
      type: 'application/vnd.microsoft.activity.message',
      value: 'You cannot approve your own request',
    });
    expect(cards).toEqual([]);
  });

  it('still answers the clicker when editing the message for everyone fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const core = fakeCore(async () => approved);
    const response = await handleCardAction(core, {
      activity: approveClick,
      replaceCardForEveryone: async () => {
        throw new Error('not allowed');
      },
    });
    expect(response.type).toBe('application/vnd.microsoft.card.adaptive');
  });

  it('answers a card that is not ours without asking the core', async () => {
    const core = fakeCore(async () => approved);
    const response = await handleCardAction(core, {
      activity: { ...base, value: { action: { data: { other: true } } } },
      replaceCardForEveryone: replacer().replaceCardForEveryone,
    });
    expect(core.handleChat).not.toHaveBeenCalled();
    expect(response.type).toBe('application/vnd.microsoft.activity.message');
  });

  it('keeps the card and shows the clicker a generic error when the core throws', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const core = fakeCore(async () => {
      throw new Error('Flagsmith is down');
    });
    const response = await handleCardAction(core, {
      activity: approveClick,
      replaceCardForEveryone: replacer().replaceCardForEveryone,
    });
    expect(response).toMatchObject({ value: expect.stringContaining("couldn't finish that") });
    expect(log).toHaveBeenCalledWith(expect.stringContaining('Flagsmith is down'));
  });
});
