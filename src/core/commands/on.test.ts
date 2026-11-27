import { describe, expect, it } from 'vitest';
import { parseCommand } from '../parse-command.js';
import {
  ADA,
  CY,
  fakeFlags,
  fakeStore,
  PLACE,
  TEST_CONFIG,
  testDeps,
  untouchableFlags,
} from '../test-fakes.js';
import { onReply } from './on.js';

// Both environments start off, so there is something to turn on.
function setup(config = TEST_CONFIG) {
  const flags = fakeFlags({ 'dev-key': false, 'prod-key': false });
  const store = fakeStore();
  return { flags, store, deps: testDeps({ flags, store, config }) };
}

const on = (text: string) => parseCommand(text);

describe('onReply outside production', () => {
  it('turns the flag on right away and tells the channel', async () => {
    const { flags, deps } = setup();
    const reply = await onReply(deps, ADA, PLACE, on('on checkout dev'));
    expect(flags.setCalls).toEqual([
      { environmentKey: 'dev-key', featureStateId: 1, enabled: true },
    ]);
    expect(reply.visibility).toBe('channel');
    expect(reply.message.tone).toBe('success');
    expect(reply.message.title).toBe('checkout turned on in dev');
    expect(reply.message.fields).toEqual([
      { label: 'Turned on by', value: 'ada' },
      { label: 'Change', value: 'off → on' },
      { label: 'Time', value: '2026-11-27 10:00 UTC' },
    ]);
  });

  it('writes an audit entry with no approver and no reason', async () => {
    const { store, deps } = setup();
    await onReply(deps, ADA, PLACE, on('on checkout DEV'));
    expect(store.audit).toEqual([
      {
        at: new Date('2026-11-27T10:00:00Z'),
        actor: ADA,
        approver: null,
        action: 'on',
        flagName: 'checkout',
        environmentKey: 'dev-key',
        before: false,
        after: true,
        reason: null,
      },
    ]);
  });

  it('explains the usage when the environment is missing', async () => {
    const reply = await onReply(
      testDeps({ flags: untouchableFlags() }),
      ADA,
      PLACE,
      on('on checkout'),
    );
    expect(reply.message.title).toBe('Usage: `on <flag> <env>`');
  });

  it('refuses someone who is not an operator, before calling Flagsmith', async () => {
    const deps = testDeps({ flags: untouchableFlags() });
    const reply = await onReply(deps, CY, PLACE, on('on checkout dev'));
    expect(reply.visibility).toBe('private');
    expect(reply.message.title).toBe('Only operators can turn flags on');
  });

  it('says so privately when the flag is already on, and changes nothing', async () => {
    const flags = fakeFlags({ 'dev-key': true, 'prod-key': false });
    const store = fakeStore();
    const reply = await onReply(testDeps({ flags, store }), ADA, PLACE, on('on checkout dev'));
    expect(reply.message.title).toBe('checkout is already on in dev');
    expect(flags.setCalls).toEqual([]);
    expect(store.audit).toEqual([]);
  });
});

describe('onReply in production', () => {
  it('posts an approval request with buttons instead of changing the flag', async () => {
    const { flags, store, deps } = setup();
    const reply = await onReply(deps, ADA, PLACE, on('on checkout production'));

    expect(flags.setCalls).toEqual([]);
    expect(store.audit).toEqual([]);
    expect(reply.visibility).toBe('channel');
    expect(reply.message.tone).toBe('warning');
    expect(reply.message.title).toBe('Approval needed: turn checkout on in production');
    expect(reply.message.buttons).toEqual([
      { label: 'Approve', style: 'primary', action: { name: 'approve', approvalId: 'a1' } },
      { label: 'Reject', style: 'danger', action: { name: 'reject', approvalId: 'a1' } },
    ]);
    expect(reply.message.text).toContain('`approve a1`');
  });

  it('saves the request for this channel with the configured expiry', async () => {
    const { store, deps } = setup();
    await onReply(deps, ADA, PLACE, on('on checkout production'));
    expect(store.approvals.get('a1')).toMatchObject({
      flagId: 5,
      flagName: 'checkout',
      environmentKey: 'prod-key',
      requestedBy: ADA,
      place: PLACE,
      status: 'pending',
      createdAt: new Date('2026-11-27T10:00:00Z'),
      expiresAt: new Date('2026-11-27T10:30:00Z'),
    });
  });

  it('refuses when nobody but the requester could approve', async () => {
    const { store, deps } = setup({ ...TEST_CONFIG, approvers: ['slack:U_ADA'] });
    const reply = await onReply(deps, ADA, PLACE, on('on checkout production'));
    expect(reply.visibility).toBe('private');
    expect(reply.message.title).toBe('No one else can approve this');
    expect(store.approvals.size).toBe(0);
  });

  it('asks for nothing when production is already on', async () => {
    const flags = fakeFlags({ 'dev-key': false, 'prod-key': true });
    const store = fakeStore();
    const reply = await onReply(
      testDeps({ flags, store }),
      ADA,
      PLACE,
      on('on checkout production'),
    );
    expect(reply.message.title).toBe('checkout is already on in production');
    expect(store.approvals.size).toBe(0);
  });
});
