import type { CoreDeps } from './create-core.js';
import type { FlagsPort, StorePort } from '../ports/index.js';
import type {
  Actor,
  Approval,
  AuditEntry,
  CoreConfig,
  Flag,
  FlagState,
  Place,
  Subscription,
} from './types/index.js';

// Shared by core tests so they run without Flagsmith or SQLite; excluded from the build.

export const CHECKOUT: Flag = { id: 5, name: 'checkout', description: 'New checkout flow' };

// Ada and Bo can both change flags and approve; Cy can do neither.
export const ADA: Actor = { platform: 'slack', userId: 'U_ADA', displayName: 'ada' };
export const BO: Actor = { platform: 'slack', userId: 'U_BO', displayName: 'bo' };
export const CY: Actor = { platform: 'slack', userId: 'U_CY', displayName: 'cy' };

export const PLACE: Place = { platform: 'slack', conversationId: 'C1' };

export const TEST_CONFIG: CoreConfig = {
  productionEnvironments: ['production'],
  operators: ['slack:U_ADA', 'slack:U_BO'],
  approvers: ['slack:U_ADA', 'slack:U_BO'],
  approvalTtlMinutes: 30,
  dashboardUrl: 'http://localhost:8000',
};

export type FakeFlags = FlagsPort & {
  setCalls: { environmentKey: string; featureStateId: number; enabled: boolean }[];
};

// One flag, checkout, in dev and production; setEnabled really changes the stored state.
export function fakeFlags(
  initial: Record<string, boolean> = { 'dev-key': false, 'prod-key': false },
): FakeFlags {
  const states = new Map<string, FlagState>(
    Object.entries(initial).map(([environmentKey, enabled], index) => [
      environmentKey,
      { featureStateId: index + 1, environmentKey, enabled, value: null },
    ]),
  );
  const setCalls: FakeFlags['setCalls'] = [];
  return {
    setCalls,
    listEnvironments: async () => [
      { name: 'dev', key: 'dev-key' },
      { name: 'production', key: 'prod-key' },
    ],
    findFlag: async (name) => (name.toLowerCase() === 'checkout' ? CHECKOUT : null),
    searchFlags: async () => [CHECKOUT],
    getStates: async () => [...states.values()],
    getState: async (_flagId, environmentKey) => states.get(environmentKey) ?? null,
    setEnabled: async (environmentKey, featureStateId, enabled) => {
      setCalls.push({ environmentKey, featureStateId, enabled });
      const current = states.get(environmentKey);
      if (!current) throw new Error(`No state for ${environmentKey}`);
      const updated = { ...current, enabled };
      states.set(environmentKey, updated);
      return updated;
    },
  };
}

// Every call fails, to prove a refused command never reaches Flagsmith.
export function untouchableFlags(): FlagsPort {
  return new Proxy({} as FlagsPort, {
    get: () => () => Promise.reject(new Error('Flagsmith should not be called')),
  });
}

export type FakeStore = StorePort & {
  approvals: Map<string, Approval>;
  audit: AuditEntry[];
  subscriptions: Subscription[];
};

// Same first-caller-wins rule as the SQLite store, kept in memory.
export function fakeStore(): FakeStore {
  const approvals = new Map<string, Approval>();
  const audit: AuditEntry[] = [];
  const subscriptions: Subscription[] = [];
  let nextId = 1;
  return {
    approvals,
    audit,
    subscriptions,
    async createApproval(request) {
      const approval: Approval = {
        ...request,
        id: `a${nextId++}`,
        status: 'pending',
        resolvedBy: null,
        resolvedAt: null,
      };
      approvals.set(approval.id, approval);
      return { ...approval };
    },
    async getApproval(id) {
      const approval = approvals.get(id);
      return approval ? { ...approval } : null;
    },
    async resolveApproval(id, outcome, by, at) {
      const approval = approvals.get(id);
      if (!approval || approval.status !== 'pending') return false;
      approvals.set(id, { ...approval, status: outcome, resolvedBy: by, resolvedAt: at });
      return true;
    },
    async appendAudit(entry) {
      audit.push(entry);
    },
    async addSubscription(subscription) {
      subscriptions.push(subscription);
    },
    // Exact flag or '*', in that environment, like the SQLite store.
    async findSubscribers(flagName, environmentKey) {
      return subscriptions
        .filter((sub) => sub.environmentKey === environmentKey)
        .filter((sub) => sub.flagName === flagName || sub.flagName === '*')
        .map((sub) => sub.place);
    },
  };
}

// A clock tests can move forward, e.g. past an approval's expiry.
export type FakeClock = { now(): Date; advanceMinutes(minutes: number): void };

export function fakeClock(start = new Date('2026-11-27T10:00:00Z')): FakeClock {
  let current = start;
  return {
    now: () => current,
    advanceMinutes(minutes) {
      current = new Date(current.getTime() + minutes * 60_000);
    },
  };
}

// Core deps with fakes everywhere; a test overrides only the part it cares about.
export function testDeps(overrides: Partial<CoreDeps> = {}): CoreDeps {
  return {
    flags: fakeFlags(),
    store: fakeStore(),
    chats: {},
    clock: fakeClock(),
    config: TEST_CONFIG,
    ...overrides,
  };
}
