import { describe, expect, it } from 'vitest';
import { ADA, BO, CY, fakeClock, fakeFlags, fakeStore, PLACE, testDeps } from '../test-fakes.js';
import { approveReply } from './approve.js';

// Ada has asked to turn checkout on in production; the request expires in 30 minutes.
async function pendingRequest(productionOn = false) {
  const flags = fakeFlags({ 'dev-key': false, 'prod-key': productionOn });
  const store = fakeStore();
  const clock = fakeClock();
  const approval = await store.createApproval({
    flagId: 5,
    flagName: 'checkout',
    environmentKey: 'prod-key',
    requestedBy: ADA,
    place: PLACE,
    createdAt: clock.now(),
    expiresAt: new Date(clock.now().getTime() + 30 * 60_000),
  });
  return { flags, store, clock, id: approval.id, deps: testDeps({ flags, store, clock }) };
}

describe('approveReply', () => {
  it('lets a second approver turn production on, editing the clicked request', async () => {
    const { flags, deps, id } = await pendingRequest();
    const reply = await approveReply(deps, BO, id, true);
    expect(flags.setCalls).toEqual([
      { environmentKey: 'prod-key', featureStateId: 2, enabled: true },
    ]);
    expect(reply.visibility).toBe('channel');
    expect(reply.replaceOriginal).toBe(true);
    expect(reply.message.title).toBe('checkout turned on in production');
    expect(reply.message.buttons).toEqual([]);
    expect(reply.message.fields).toEqual([
      { label: 'Requested by', value: 'ada' },
      { label: 'Approved by', value: 'bo' },
      { label: 'Change', value: 'off → on' },
      { label: 'Time', value: '2026-11-27 10:00 UTC' },
    ]);
  });

  it('records the requester and the approver in the audit log', async () => {
    const { store, deps, id } = await pendingRequest();
    await approveReply(deps, BO, id, true);
    expect(store.audit).toEqual([
      {
        at: new Date('2026-11-27T10:00:00Z'),
        actor: ADA,
        approver: BO,
        action: 'on',
        flagName: 'checkout',
        environmentKey: 'prod-key',
        before: false,
        after: true,
        reason: null,
      },
    ]);
    expect(store.approvals.get(id)).toMatchObject({ status: 'approved', resolvedBy: BO });
  });

  it('posts a new message instead of editing when approve is typed', async () => {
    const { deps, id } = await pendingRequest();
    const reply = await approveReply(deps, BO, id, false);
    expect(reply.replaceOriginal).toBe(false);
    expect(reply.visibility).toBe('channel');
  });

  it("refuses the requester's own approval and leaves the request open", async () => {
    const { flags, store, deps, id } = await pendingRequest();
    const reply = await approveReply(deps, ADA, id, true);
    expect(reply.visibility).toBe('private');
    expect(reply.replaceOriginal).toBe(false);
    expect(reply.message.title).toBe("You can't approve your own request");
    expect(flags.setCalls).toEqual([]);
    expect(store.approvals.get(id)?.status).toBe('pending');
  });

  it('refuses someone who is not an approver', async () => {
    const { deps, id } = await pendingRequest();
    const reply = await approveReply(deps, CY, id, true);
    expect(reply.message.title).toBe('Only approvers can approve');
    expect(reply.message.text).toContain('slack:U_CY');
  });

  it('changes the flag only once when approve is clicked twice', async () => {
    const { flags, store, deps, id } = await pendingRequest();
    await approveReply(deps, BO, id, true);
    const second = await approveReply(deps, BO, id, true);
    expect(second.visibility).toBe('private');
    expect(second.message.title).toBe('This request was already approved by bo');
    expect(flags.setCalls).toHaveLength(1);
    expect(store.audit).toHaveLength(1);
  });

  it('closes an expired request without changing the flag', async () => {
    const { flags, store, clock, deps, id } = await pendingRequest();
    clock.advanceMinutes(31);
    const reply = await approveReply(deps, BO, id, true);
    expect(reply.replaceOriginal).toBe(true);
    expect(reply.message.title).toBe('Request to turn checkout on in production expired');
    expect(reply.message.text).toContain('`on checkout production`');
    expect(flags.setCalls).toEqual([]);
    expect(store.approvals.get(id)?.status).toBe('expired');

    const again = await approveReply(deps, BO, id, true);
    expect(again.message.title).toBe('This request was already expired');
  });

  it('notes it and changes nothing when production was turned on meanwhile', async () => {
    const { flags, store, deps, id } = await pendingRequest(true);
    const reply = await approveReply(deps, BO, id, true);
    expect(reply.message.text).toBe('It was already on, so nothing changed.');
    expect(flags.setCalls).toEqual([]);
    expect(store.audit).toEqual([]);
    expect(store.approvals.get(id)?.status).toBe('approved');
  });

  it('says so for an unknown request ID', async () => {
    const { deps } = await pendingRequest();
    const reply = await approveReply(deps, BO, 'zz', false);
    expect(reply.message.title).toBe('No approval request zz');
  });

  it('explains the usage when no ID is typed', async () => {
    const reply = await approveReply(testDeps(), BO, '', false);
    expect(reply.message.title).toBe('Usage: `approve <id>`');
  });
});
