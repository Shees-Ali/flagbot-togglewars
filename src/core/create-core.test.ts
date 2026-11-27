import { describe, expect, it } from 'vitest';
import { createCore, type CoreDeps } from './create-core.js';
import type { ChatInput } from './types/index.js';
import type { FlagsPort, StorePort } from '../ports/index.js';
import { ADA, fakeFlags, PLACE, testDeps } from './test-fakes.js';

// Any call fails loudly, since these tests must not touch flags or storage.
const unused = new Proxy({}, { get: () => () => Promise.reject(new Error('not used')) });

// A Flagsmith with one flag in one environment, for the routing tests.
const oneFlag: FlagsPort = {
  listEnvironments: async () => [{ name: 'dev', key: 'dev-key' }],
  findFlag: async () => ({ id: 1, name: 'checkout', description: '' }),
  searchFlags: async () => [{ id: 1, name: 'checkout', description: '' }],
  getStates: async () => [
    { featureStateId: 1, environmentKey: 'dev-key', enabled: true, value: null },
  ],
  getState: () => Promise.reject(new Error('not used')),
  setEnabled: () => Promise.reject(new Error('not used')),
};

// A core with test config and no real adapters.
function makeCore(flags: FlagsPort = unused as FlagsPort) {
  const deps: CoreDeps = {
    flags,
    store: unused as StorePort,
    chats: {},
    clock: { now: () => new Date('2026-11-26T09:00:00Z') },
    config: {
      productionEnvironments: ['production'],
      operators: [],
      approvers: [],
      approvalTtlMinutes: 30,
      dashboardUrl: 'http://localhost:8000',
    },
  };
  return createCore(deps);
}

// Builds a typed chat message from one Slack user in one channel.
function text(value: string): ChatInput {
  return {
    kind: 'text',
    text: value,
    actor: { platform: 'slack', userId: 'U1', displayName: 'Ada' },
    place: { platform: 'slack', conversationId: 'C1' },
  };
}

describe('createCore', () => {
  it('answers help privately with the command list', async () => {
    const reply = await makeCore().handleChat(text('help'));
    expect(reply.visibility).toBe('private');
    expect(reply.message.fields.map((f) => f.label)).toContain('status <flag>');
  });

  it('treats an empty command as help', async () => {
    const reply = await makeCore().handleChat(text('   '));
    expect(reply.message.title).toBe('Flagbot commands');
  });

  it('names an unknown command and points to help', async () => {
    const reply = await makeCore().handleChat(text('Toggle checkout'));
    expect(reply.message.tone).toBe('danger');
    expect(reply.message.title).toBe('Unknown command: toggle');
  });

  it('routes status to Flagsmith', async () => {
    const reply = await makeCore(oneFlag).handleChat(text('STATUS checkout'));
    expect(reply.message.fields).toEqual([{ label: 'dev', value: 'on' }]);
  });

  it('routes whoami to the person who typed it', async () => {
    const reply = await makeCore().handleChat(text('whoami'));
    expect(reply.message.fields[0]).toEqual({ label: 'ID', value: 'slack:U1' });
  });

  it('routes search to Flagsmith', async () => {
    const reply = await makeCore(oneFlag).handleChat(text('search check out'));
    expect(reply.message.title).toBe('Flags matching "check out"');
  });

  it('routes off to the kill switch', async () => {
    const flags = fakeFlags({ 'prod-key': true });
    const core = createCore(testDeps({ flags }));
    const input: ChatInput = {
      kind: 'text',
      text: 'off checkout production broken',
      actor: ADA,
      place: PLACE,
    };
    const reply = await core.handleChat(input);
    expect(reply.message.title).toBe('checkout turned off in production');
    expect(flags.setCalls).toHaveLength(1);
  });

  it('routes on, asking for approval in production', async () => {
    const core = createCore(testDeps());
    const input: ChatInput = {
      kind: 'text',
      text: 'on checkout production',
      actor: ADA,
      place: PLACE,
    };
    const reply = await core.handleChat(input);
    expect(reply.message.title).toBe('Approval needed: turn checkout on in production');
  });
});
