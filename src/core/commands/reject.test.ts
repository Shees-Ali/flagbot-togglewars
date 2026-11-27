import { describe, expect, it } from 'vitest';
import { ADA, BO, CY, fakeClock, fakeFlags, fakeStore, PLACE, testDeps } from '../test-fakes.js';
import { approveReply } from './approve.js';
import { rejectReply } from './reject.js';

// Ada has asked to turn checkout on in production.
async function pendingRequest() {
  const flags = fakeFlags({ 'dev-key': false, 'prod-key': false });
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
  return { flags, store, id: approval.id, deps: testDeps({ flags, store, clock }) };
}

describe('rejectReply', () => {
  it('lets an approver reject, editing the request and changing nothing', async () => {
    const { flags, store, deps, id } = await pendingRequest();
    const reply = await rejectReply(deps, BO, id, true);
    expect(reply.visibility).toBe('channel');
    expect(reply.replaceOriginal).toBe(true);
    expect(reply.message.title).toBe('Request to turn checkout on in production rejected');
    expect(reply.message.fields).toContainEqual({ label: 'Rejected by', value: 'bo' });
    expect(reply.message.buttons).toEqual([]);
    expect(flags.setCalls).toEqual([]);
    expect(store.audit).toEqual([]);
    expect(store.approvals.get(id)).toMatchObject({ status: 'rejected', resolvedBy: BO });
  });

  it('lets the requester withdraw their own request', async () => {
    const { store, deps, id } = await pendingRequest();
    await rejectReply(deps, ADA, id, true);
    expect(store.approvals.get(id)?.status).toBe('rejected');
  });

  it('refuses someone who is neither an approver nor the requester', async () => {
    const { store, deps, id } = await pendingRequest();
    const reply = await rejectReply(deps, CY, id, true);
    expect(reply.visibility).toBe('private');
    expect(reply.message.title).toBe('Only approvers or the requester can reject this');
    expect(store.approvals.get(id)?.status).toBe('pending');
  });

  it('cannot undo a request that was already approved', async () => {
    const { flags, deps, id } = await pendingRequest();
    await approveReply(deps, BO, id, true);
    const reply = await rejectReply(deps, BO, id, true);
    expect(reply.message.title).toBe('This request was already approved by bo');
    expect(flags.setCalls).toHaveLength(1);
  });

  it('explains the usage when no ID is typed', async () => {
    const reply = await rejectReply(testDeps(), BO, '', false);
    expect(reply.message.title).toBe('Usage: `reject <id>`');
  });
});
