import { describe, expect, it } from 'vitest';
import { parseCommand } from '../parse-command.js';
import { PLACE, fakeStore, testDeps } from '../test-fakes.js';
import { subscribeReply } from './subscribe.js';

// A store that records subscriptions, with the rest of the deps faked.
function setup() {
  const store = fakeStore();
  return { store, deps: testDeps({ store }) };
}

describe('subscribeReply', () => {
  it('saves the subscription under Flagsmith’s spelling and tells the channel', async () => {
    const { store, deps } = setup();
    const reply = await subscribeReply(deps, PLACE, parseCommand('subscribe CHECKOUT Production'));
    expect(store.subscriptions).toEqual([
      { flagName: 'checkout', environmentKey: 'prod-key', place: PLACE },
    ]);
    expect(reply.visibility).toBe('channel');
    expect(reply.message.title).toBe('Changes to checkout in production will be posted here');
  });

  it('subscribes to every flag with *', async () => {
    const { store, deps } = setup();
    const reply = await subscribeReply(deps, PLACE, parseCommand('subscribe * dev'));
    expect(store.subscriptions).toEqual([
      { flagName: '*', environmentKey: 'dev-key', place: PLACE },
    ]);
    expect(reply.message.title).toBe('Changes to every flag in dev will be posted here');
  });

  it('shows the usage when a part is missing', async () => {
    const { store, deps } = setup();
    const reply = await subscribeReply(deps, PLACE, parseCommand('subscribe checkout'));
    expect(reply.visibility).toBe('private');
    expect(reply.message.title).toContain('Usage');
    expect(store.subscriptions).toEqual([]);
  });

  it('lists the real environments for an unknown one', async () => {
    const { store, deps } = setup();
    const reply = await subscribeReply(deps, PLACE, parseCommand('subscribe checkout staging'));
    expect(reply.message.title).toBe('No environment named staging');
    expect(reply.message.text).toBe('Flagsmith has: dev, production.');
    expect(store.subscriptions).toEqual([]);
  });

  it('refuses an unknown flag', async () => {
    const { store, deps } = setup();
    const reply = await subscribeReply(deps, PLACE, parseCommand('subscribe nope production'));
    expect(reply.visibility).toBe('private');
    expect(store.subscriptions).toEqual([]);
  });
});
