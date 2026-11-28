import { afterEach, describe, expect, it, vi } from 'vitest';
import type { IAdaptiveCard } from '@microsoft/teams.cards';
import type { Core } from '../../core/create-core.js';
import type { Reply } from '../../core/types/index.js';
import { handleMessage } from './handle-message.js';

const activity = {
  from: { id: '29:x', aadObjectId: 'aad-1', name: 'Ada' },
  conversation: { id: 'conv-1' },
  text: '<at>Flagbot</at> help',
};

const helpLike: Reply = {
  visibility: 'private',
  replaceOriginal: false,
  message: { tone: 'info', title: 'Flagbot commands', fields: [], buttons: [] },
};

// A core whose handleChat runs the given function, with every call recorded.
function fakeCore(handleChat: Core['handleChat']): Core {
  return { handleChat: vi.fn(handleChat), handleFlagChanged: vi.fn(async () => {}) };
}

// Collects the cards the handler sends.
function recorder() {
  const sent: IAdaptiveCard[] = [];
  return { sent, send: async (card: IAdaptiveCard) => sent.push(card) };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('handleMessage', () => {
  it('passes the cleaned text to the core and sends the reply as a card', async () => {
    const core = fakeCore(async () => helpLike);
    const { sent, send } = recorder();
    await handleMessage(core, { activity, send });
    expect(core.handleChat).toHaveBeenCalledWith(expect.objectContaining({ text: 'help' }));
    expect(sent[0]?.fallbackText).toBe('Flagbot commands');
  });

  it('sends a generic error card and logs the cause when the core throws', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const core = fakeCore(async () => {
      throw new Error('Flagsmith is down');
    });
    const { sent, send } = recorder();
    await handleMessage(core, { activity, send });
    expect(sent[0]?.fallbackText).toBe("Flagbot couldn't finish that");
    expect(log).toHaveBeenCalledWith(expect.stringContaining('Flagsmith is down'));
  });
});
