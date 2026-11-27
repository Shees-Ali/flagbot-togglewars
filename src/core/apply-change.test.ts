import { describe, expect, it } from 'vitest';
import { applyChange } from './apply-change.js';
import { ADA, BO, CHECKOUT, fakeFlags, fakeStore, testDeps } from './test-fakes.js';

describe('applyChange', () => {
  it('changes the flag, then records the requester, approver, before and after', async () => {
    const flags = fakeFlags({ 'prod-key': false });
    const store = fakeStore();
    const target = {
      flag: CHECKOUT,
      environment: { name: 'production', key: 'prod-key', isProduction: true },
      state: { featureStateId: 1, environmentKey: 'prod-key', enabled: false, value: null },
    };

    const result = await applyChange(testDeps({ flags, store }), {
      target,
      enabled: true,
      actor: ADA,
      approver: BO,
      reason: null,
    });

    expect(result).toEqual({ before: false, after: true, at: new Date('2026-11-27T10:00:00Z') });
    expect(store.audit).toHaveLength(1);
    expect(store.audit[0]).toMatchObject({ action: 'on', actor: ADA, approver: BO, before: false });
  });
});
