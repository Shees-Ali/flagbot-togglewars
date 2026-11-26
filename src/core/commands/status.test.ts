import { describe, expect, it } from 'vitest';
import type { FlagsPort } from '../../ports/index.js';
import type { CoreConfig, Flag, FlagState } from '../types/index.js';
import { statusReply } from './status.js';

const CONFIG: CoreConfig = {
  productionEnvironments: ['production'],
  operators: [],
  approvers: [],
  approvalTtlMinutes: 30,
  dashboardUrl: 'http://localhost:8000',
};

const CHECKOUT: Flag = { id: 5, name: 'checkout', description: 'New checkout flow' };

const state = (environmentKey: string, enabled: boolean, value: string | null): FlagState => ({
  featureStateId: 1,
  environmentKey,
  enabled,
  value,
});

// A Flagsmith with one flag in three environments; staging has no state, to check "not set".
function fakeFlags(overrides: Partial<FlagsPort> = {}): FlagsPort {
  return {
    listEnvironments: async () => [
      { name: 'dev', key: 'dev-key' },
      { name: 'staging', key: 'stage-key' },
      { name: 'production', key: 'prod-key' },
    ],
    findFlag: async (name) => (name === 'checkout' ? CHECKOUT : null),
    searchFlags: async () => [],
    getStates: async () => [state('dev-key', true, 'blue'), state('prod-key', false, null)],
    getState: () => Promise.reject(new Error('not used')),
    setEnabled: () => Promise.reject(new Error('not used')),
    ...overrides,
  };
}

describe('statusReply', () => {
  it('shows the flag in every environment, privately, with a dashboard link', async () => {
    const reply = await statusReply(fakeFlags(), CONFIG, 'checkout');
    expect(reply.visibility).toBe('private');
    expect(reply.message.title).toBe('checkout');
    expect(reply.message.text).toBe('New checkout flow');
    expect(reply.message.fields).toEqual([
      { label: 'dev', value: 'on · value: blue' },
      { label: 'staging', value: 'not set' },
      { label: 'production (production)', value: 'off' },
    ]);
    expect(reply.message.link?.url).toBe('http://localhost:8000');
  });

  it('leaves out an empty description', async () => {
    const flags = fakeFlags({ findFlag: async () => ({ ...CHECKOUT, description: '' }) });
    const reply = await statusReply(flags, CONFIG, 'checkout');
    expect(reply.message).not.toHaveProperty('text');
  });

  it('suggests close names when the flag is not found', async () => {
    const searched: string[] = [];
    const flags = fakeFlags({
      searchFlags: async (text) => {
        searched.push(text);
        return [CHECKOUT, { ...CHECKOUT, name: 'chart_colours' }];
      },
    });
    const reply = await statusReply(flags, CONFIG, 'chekout');
    expect(searched).toEqual(['che']);
    expect(reply.message.tone).toBe('danger');
    expect(reply.message.title).toBe('No flag named chekout');
    expect(reply.message.text).toBe('Did you mean: checkout?');
  });

  it('points to search when nothing is close', async () => {
    const reply = await statusReply(fakeFlags(), CONFIG, 'zzz');
    expect(reply.message.text).toContain('search');
  });

  it('explains the usage when no flag is given', async () => {
    const reply = await statusReply(fakeFlags(), CONFIG, '');
    expect(reply.message.title).toBe('Usage: `status <flag>`');
  });

  it('lets a Flagsmith failure through for the adapter to report', async () => {
    const flags = fakeFlags({ getStates: () => Promise.reject(new Error('Flagsmith down')) });
    await expect(statusReply(flags, CONFIG, 'checkout')).rejects.toThrow('Flagsmith down');
  });
});
