import { describe, expect, it } from 'vitest';
import type { FlagsPort } from '../../ports/index.js';
import { parseCommand } from '../parse-command.js';
import { ADA, CY, fakeFlags, fakeStore, testDeps } from '../test-fakes.js';
import { offReply } from './off.js';

// Any Flagsmith call fails, to prove a refused command never reaches Flagsmith.
const untouchable = new Proxy({} as FlagsPort, {
  get: () => () => Promise.reject(new Error('Flagsmith should not be called')),
});

// Production starts on, so there is something to turn off.
function setup() {
  const flags = fakeFlags({ 'dev-key': false, 'prod-key': true });
  const store = fakeStore();
  return { flags, store, deps: testDeps({ flags, store }) };
}

describe('offReply', () => {
  it('turns the flag off right away and tells the channel who, why and when', async () => {
    const { flags, deps } = setup();
    const reply = await offReply(
      deps,
      ADA,
      parseCommand('off checkout production checkout errors'),
    );
    expect(flags.setCalls).toEqual([
      { environmentKey: 'prod-key', featureStateId: 2, enabled: false },
    ]);
    expect(reply.visibility).toBe('channel');
    expect(reply.message.tone).toBe('danger');
    expect(reply.message.title).toBe('checkout turned off in production');
    expect(reply.message.fields).toEqual([
      { label: 'Turned off by', value: 'ada' },
      { label: 'Reason', value: 'checkout errors' },
      { label: 'Change', value: 'on → off' },
      { label: 'Time', value: '2026-11-27 10:00 UTC' },
    ]);
  });

  it('writes an audit entry with who, before, after, reason and time', async () => {
    const { store, deps } = setup();
    await offReply(deps, ADA, parseCommand('off checkout production "checkout errors"'));
    expect(store.audit).toEqual([
      {
        at: new Date('2026-11-27T10:00:00Z'),
        actor: ADA,
        approver: null,
        action: 'off',
        flagName: 'checkout',
        environmentKey: 'prod-key',
        before: true,
        after: false,
        reason: 'checkout errors',
      },
    ]);
  });

  it('keeps the reason as typed', async () => {
    const { store, deps } = setup();
    await offReply(deps, ADA, parseCommand('off checkout production  two  spaces, kept'));
    expect(store.audit[0]?.reason).toBe('two  spaces, kept');
  });

  it('explains the usage when the environment is missing', async () => {
    const reply = await offReply(
      testDeps({ flags: untouchable }),
      ADA,
      parseCommand('off checkout'),
    );
    expect(reply.visibility).toBe('private');
    expect(reply.message.title).toBe('Usage: `off <flag> <env> <reason>`');
  });

  it('refuses without a reason', async () => {
    const deps = testDeps({ flags: untouchable });
    const reply = await offReply(deps, ADA, parseCommand('off checkout production'));
    expect(reply.message.tone).toBe('danger');
    expect(reply.message.title).toBe('A reason is required to turn a flag off');
  });

  it('refuses someone who is not an operator, before calling Flagsmith', async () => {
    const deps = testDeps({ flags: untouchable });
    const reply = await offReply(deps, CY, parseCommand('off checkout production broken'));
    expect(reply.visibility).toBe('private');
    expect(reply.message.title).toBe('Only operators can turn flags off');
    expect(reply.message.text).toContain('slack:U_CY');
  });

  it('says so privately when the flag is already off, and changes nothing', async () => {
    const { flags, store, deps } = setup();
    const reply = await offReply(deps, ADA, parseCommand('off checkout dev not needed'));
    expect(reply.visibility).toBe('private');
    expect(reply.message.title).toBe('checkout is already off in dev');
    expect(flags.setCalls).toEqual([]);
    expect(store.audit).toEqual([]);
  });

  it('passes on a not-found reply for an unknown environment', async () => {
    const { deps } = setup();
    const reply = await offReply(deps, ADA, parseCommand('off checkout staging broken'));
    expect(reply.message.title).toBe('No environment named staging');
  });

  it('lets a Flagsmith failure through and writes no audit entry', async () => {
    const { store } = setup();
    const flags = fakeFlags({ 'prod-key': true });
    flags.setEnabled = () => Promise.reject(new Error('Flagsmith down'));
    const deps = testDeps({ flags, store });
    await expect(
      offReply(deps, ADA, parseCommand('off checkout production broken')),
    ).rejects.toThrow('Flagsmith down');
    expect(store.audit).toEqual([]);
  });
});
