import { describe, expect, it } from 'vitest';
import type { Actor, NewApproval, Place } from '../../core/types/index.js';
import { createSqliteStore } from './create-sqlite-store.js';
import { openDatabase } from './open-database.js';

const ADA: Actor = { platform: 'slack', userId: 'U1', displayName: 'Ada' };
const BEN: Actor = { platform: 'slack', userId: 'U2', displayName: 'Ben' };
const CHANNEL: Place = { platform: 'slack', conversationId: 'C1' };
const THREAD: Place = { platform: 'teams', conversationId: '19:abc', threadId: 't1' };

const request: NewApproval = {
  flagId: 5,
  flagName: 'checkout',
  environmentKey: 'prod-key',
  requestedBy: ADA,
  place: CHANNEL,
  createdAt: new Date('2026-11-27T09:00:00Z'),
  expiresAt: new Date('2026-11-27T09:30:00Z'),
};

// A fresh in-memory database for every test, so tests never see each other's rows.
function setup() {
  const db = openDatabase(':memory:');
  return { db, store: createSqliteStore(db) };
}

describe('createSqliteStore approvals', () => {
  it('creates a pending approval with a short ID and reads it back unchanged', async () => {
    const { store } = setup();
    const created = await store.createApproval(request);
    expect(created.id).toMatch(/^[0-9a-f]{8}$/);
    expect(created.status).toBe('pending');
    expect(await store.getApproval(created.id)).toEqual(created);
  });

  it('returns null for an unknown ID', async () => {
    const { store } = setup();
    expect(await store.getApproval('nope')).toBeNull();
  });

  it('resolves a request only once, so double clicks are safe', async () => {
    const { store } = setup();
    const { id } = await store.createApproval(request);
    const at = new Date('2026-11-27T09:05:00Z');
    expect(await store.resolveApproval(id, 'approved', BEN, at)).toBe(true);
    expect(await store.resolveApproval(id, 'rejected', BEN, at)).toBe(false);
    expect(await store.getApproval(id)).toMatchObject({
      status: 'approved',
      resolvedBy: BEN,
      resolvedAt: at,
    });
  });

  it('stores an expiry with nobody resolving it', async () => {
    const { store } = setup();
    const { id } = await store.createApproval(request);
    expect(await store.resolveApproval(id, 'expired', null, new Date())).toBe(true);
    expect(await store.getApproval(id)).toMatchObject({ status: 'expired', resolvedBy: null });
  });
});

describe('createSqliteStore audit log', () => {
  it('appends an entry with who, approver, before and after', async () => {
    const { db, store } = setup();
    await store.appendAudit({
      at: new Date('2026-11-27T09:05:00Z'),
      actor: ADA,
      approver: BEN,
      action: 'on',
      flagName: 'checkout',
      environmentKey: 'prod-key',
      before: false,
      after: true,
      reason: null,
    });
    expect(db.prepare('SELECT * FROM audit_log').all()).toEqual([
      {
        id: 1,
        at: '2026-11-27T09:05:00.000Z',
        actor: JSON.stringify(ADA),
        approver: JSON.stringify(BEN),
        action: 'on',
        flag_name: 'checkout',
        environment_key: 'prod-key',
        before: 0,
        after: 1,
        reason: null,
      },
    ]);
  });
});

describe('createSqliteStore subscriptions', () => {
  it('keeps one row when the same place subscribes twice', async () => {
    const { db, store } = setup();
    const subscription = { flagName: 'checkout', environmentKey: 'prod-key', place: CHANNEL };
    await store.addSubscription(subscription);
    await store.addSubscription(subscription);
    expect(db.prepare('SELECT COUNT(*) AS n FROM subscriptions').get()).toEqual({ n: 1 });
  });

  it('finds exact and * subscribers once each, only for that environment', async () => {
    const { store } = setup();
    await store.addSubscription({
      flagName: 'checkout',
      environmentKey: 'prod-key',
      place: CHANNEL,
    });
    await store.addSubscription({ flagName: '*', environmentKey: 'prod-key', place: CHANNEL });
    await store.addSubscription({ flagName: '*', environmentKey: 'prod-key', place: THREAD });
    await store.addSubscription({ flagName: 'checkout', environmentKey: 'dev-key', place: THREAD });
    expect(await store.findSubscribers('checkout', 'prod-key')).toEqual([CHANNEL, THREAD]);
    expect(await store.findSubscribers('banner', 'staging-key')).toEqual([]);
  });
});
