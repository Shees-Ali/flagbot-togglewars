import { describe, expect, it } from 'vitest';
import type { NeutralMessage } from '../../core/types/index.js';
import { postToPlace, type PostMessageClient } from './post-to-place.js';

const message: NeutralMessage = {
  tone: 'danger',
  title: 'checkout turned off in production',
  fields: [],
  buttons: [],
};

// Records every postMessage call, or fails each with the given error.
function fakeClient(error?: Error) {
  const calls: Parameters<PostMessageClient['chat']['postMessage']>[0][] = [];
  const client: PostMessageClient = {
    chat: {
      async postMessage(args) {
        if (error) throw error;
        calls.push(args);
      },
    },
  };
  return { calls, client };
}

describe('postToPlace', () => {
  it('posts the rendered message to the channel', async () => {
    const { calls, client } = fakeClient();
    await postToPlace(client, { platform: 'slack', conversationId: 'C1' }, message);
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ channel: 'C1', text: 'checkout turned off in production' });
    expect(calls[0]?.thread_ts).toBeUndefined();
  });

  it('posts in the thread when the subscription came from one', async () => {
    const { calls, client } = fakeClient();
    await postToPlace(
      client,
      { platform: 'slack', conversationId: 'C1', threadId: '17.1' },
      message,
    );
    expect(calls[0]?.thread_ts).toBe('17.1');
  });

  it('explains how to fix a private channel the bot is not in', async () => {
    const { client } = fakeClient(new Error('An API error occurred: not_in_channel'));
    await expect(
      postToPlace(client, { platform: 'slack', conversationId: 'G1' }, message),
    ).rejects.toThrow('invite the bot to that private channel');
  });

  it('passes other errors through', async () => {
    const { client } = fakeClient(new Error('ratelimited'));
    await expect(
      postToPlace(client, { platform: 'slack', conversationId: 'C1' }, message),
    ).rejects.toThrow('ratelimited');
  });
});
