import { describe, expect, it } from 'vitest';
import { createCore, type CoreDeps } from './create-core.js';
import type { ChatInput } from './types/index.js';
import type { FlagsPort, StorePort } from '../ports/index.js';

// Any call fails loudly, since these tests must not touch flags or storage.
const unused = new Proxy({}, { get: () => () => Promise.reject(new Error('not used')) });

// A core with test config and no real adapters.
function makeCore() {
  const deps: CoreDeps = {
    flags: unused as FlagsPort,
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
});
