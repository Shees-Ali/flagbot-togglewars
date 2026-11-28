import { describe, expect, it } from 'vitest';
import type { NeutralMessage } from '../../core/types/index.js';
import type { CardMessage } from './card-message.js';
import { createTeamsChat } from './create-teams-chat.js';
import { createServiceUrls } from './service-urls.js';

const message: NeutralMessage = {
  tone: 'success',
  title: 'checkout turned on in production',
  fields: [],
  buttons: [],
};

// Records what would be sent to Teams.
function recorder() {
  const sent: { serviceUrl: string | undefined; conversationId: string; activity: CardMessage }[] =
    [];
  return {
    sent,
    create: async (
      serviceUrl: string | undefined,
      conversationId: string,
      activity: CardMessage,
    ) => {
      sent.push({ serviceUrl, conversationId, activity });
    },
  };
}

describe('createTeamsChat', () => {
  it('posts the message as a card to the conversation, through the address it last used', async () => {
    const urls = createServiceUrls();
    urls.remember('conv-1', 'http://localhost:56150/_connector');
    const { sent, create } = recorder();
    await createTeamsChat(create, urls).post(
      { platform: 'teams', conversationId: 'conv-1' },
      message,
    );
    expect(sent).toHaveLength(1);
    expect(sent[0]?.serviceUrl).toBe('http://localhost:56150/_connector');
    expect(sent[0]?.conversationId).toBe('conv-1');
    expect(sent[0]?.activity.attachments[0]?.content.fallbackText).toBe(
      'checkout turned on in production',
    );
  });

  it('leaves the address to the SDK default for a conversation it has not heard from', async () => {
    const { sent, create } = recorder();
    await createTeamsChat(create, createServiceUrls()).post(
      { platform: 'teams', conversationId: 'conv-2' },
      message,
    );
    expect(sent[0]?.serviceUrl).toBeUndefined();
  });
});

describe('createServiceUrls', () => {
  it('keeps the latest address and ignores a missing one', () => {
    const urls = createServiceUrls();
    urls.remember('conv-1', 'http://old');
    urls.remember('conv-1', 'http://new');
    urls.remember('conv-1', undefined);
    expect(urls.urlFor('conv-1')).toBe('http://new');
    expect(urls.urlFor('other')).toBeUndefined();
  });
});
