import { describe, expect, it } from 'vitest';
import type { ChatPort } from '../ports/index.js';
import { notifyFlagChanged } from './notify-flag-changed.js';
import { fakeStore, testDeps, untouchableFlags } from './test-fakes.js';
import type { FlagChangedEvent, NeutralMessage, Place } from './types/index.js';

const SLACK: Place = { platform: 'slack', conversationId: 'C1' };
const TEAMS: Place = { platform: 'teams', conversationId: 'conv-1' };

const turnedOff: FlagChangedEvent = {
  environmentKey: 'prod-key',
  flagName: 'checkout',
  before: { enabled: true, value: null },
  after: { enabled: false, value: null },
  changedBy: 'ada@example.com',
  at: new Date('2026-11-29T03:00:00Z'),
};

// A chat that records every post, or fails each one when told to.
function fakeChat(fail = false) {
  const posts: { place: Place; message: NeutralMessage }[] = [];
  const chat: ChatPort = {
    async post(place, message) {
      if (fail) throw new Error('channel not found');
      posts.push({ place, message });
    },
  };
  return { posts, chat };
}

describe('notifyFlagChanged', () => {
  it('posts the change to every subscribed place on its own platform', async () => {
    const store = fakeStore();
    await store.addSubscription({ flagName: 'checkout', environmentKey: 'prod-key', place: SLACK });
    await store.addSubscription({ flagName: '*', environmentKey: 'prod-key', place: TEAMS });
    const slack = fakeChat();
    const teams = fakeChat();
    await notifyFlagChanged(
      testDeps({ store, chats: { slack: slack.chat, teams: teams.chat } }),
      turnedOff,
    );
    expect(slack.posts.map((post) => post.place)).toEqual([SLACK]);
    expect(teams.posts.map((post) => post.place)).toEqual([TEAMS]);
    expect(slack.posts[0]?.message.title).toBe('checkout turned off in production');
  });

  it('does nothing, not even a Flagsmith call, when nobody subscribed', async () => {
    const slack = fakeChat();
    await notifyFlagChanged(
      testDeps({ flags: untouchableFlags(), chats: { slack: slack.chat } }),
      turnedOff,
    );
    expect(slack.posts).toEqual([]);
  });

  it('ignores subscriptions in other environments', async () => {
    const store = fakeStore();
    await store.addSubscription({ flagName: 'checkout', environmentKey: 'dev-key', place: SLACK });
    const slack = fakeChat();
    await notifyFlagChanged(testDeps({ store, chats: { slack: slack.chat } }), turnedOff);
    expect(slack.posts).toEqual([]);
  });

  it('skips places on a platform that is turned off', async () => {
    const store = fakeStore();
    await store.addSubscription({ flagName: 'checkout', environmentKey: 'prod-key', place: TEAMS });
    await expect(
      notifyFlagChanged(testDeps({ store, chats: {} }), turnedOff),
    ).resolves.toBeUndefined();
  });

  it('still posts to the others when one place fails, then reports the failure', async () => {
    const store = fakeStore();
    await store.addSubscription({ flagName: 'checkout', environmentKey: 'prod-key', place: SLACK });
    await store.addSubscription({ flagName: 'checkout', environmentKey: 'prod-key', place: TEAMS });
    const teams = fakeChat();
    await expect(
      notifyFlagChanged(
        testDeps({ store, chats: { slack: fakeChat(true).chat, teams: teams.chat } }),
        turnedOff,
      ),
    ).rejects.toThrow('Posted a flag change to 1 of 2 places. slack C1: channel not found');
    expect(teams.posts).toHaveLength(1);
  });

  it('falls back to the environment key when Flagsmith no longer lists it', async () => {
    const store = fakeStore();
    await store.addSubscription({ flagName: 'checkout', environmentKey: 'old-key', place: SLACK });
    const slack = fakeChat();
    await notifyFlagChanged(testDeps({ store, chats: { slack: slack.chat } }), {
      ...turnedOff,
      environmentKey: 'old-key',
    });
    expect(slack.posts[0]?.message.title).toBe('checkout turned off in old-key');
  });
});
