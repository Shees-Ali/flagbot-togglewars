import { describe, expect, it } from 'vitest';
import {
  canApprove,
  canReject,
  hasOtherApprover,
  isApprover,
  isOperator,
  userKey,
} from './permissions.js';
import type { Actor, Approval, CoreConfig } from './types/index.js';

const CONFIG: CoreConfig = {
  productionEnvironments: ['production'],
  operators: ['slack:U1', 'teams:29:abc'],
  approvers: ['slack:U1', 'slack:U2'],
  approvalTtlMinutes: 30,
  dashboardUrl: 'http://localhost:8000',
};

const person = (platform: Actor['platform'], userId: string): Actor => ({
  platform,
  userId,
  displayName: userId,
});

const approvalBy = (requestedBy: Actor): Approval => ({
  id: 'a1',
  flagId: 1,
  flagName: 'checkout',
  environmentKey: 'prod-key',
  requestedBy,
  place: { platform: 'slack', conversationId: 'C1' },
  status: 'pending',
  createdAt: new Date(),
  expiresAt: new Date(),
  resolvedBy: null,
  resolvedAt: null,
});

describe('permissions', () => {
  it('writes users as platform:userId', () => {
    expect(userKey(person('teams', '29:abc'))).toBe('teams:29:abc');
  });

  it('matches operators and approvers by platform and exact ID', () => {
    expect(isOperator(CONFIG, person('slack', 'U1'))).toBe(true);
    expect(isOperator(CONFIG, person('teams', '29:abc'))).toBe(true);
    expect(isOperator(CONFIG, person('slack', 'u1'))).toBe(false);
    expect(isOperator(CONFIG, person('teams', 'U1'))).toBe(false);
    expect(isApprover(CONFIG, person('slack', 'U2'))).toBe(true);
    expect(isApprover(CONFIG, person('teams', '29:abc'))).toBe(false);
  });

  it('lets a different approver approve, but never the requester or a non-approver', () => {
    const approval = approvalBy(person('slack', 'U1'));
    expect(canApprove(CONFIG, approval, person('slack', 'U2'))).toBe(true);
    expect(canApprove(CONFIG, approval, person('slack', 'U1'))).toBe(false);
    expect(canApprove(CONFIG, approval, person('slack', 'U3'))).toBe(false);
  });

  it('lets any approver or the requester reject, but nobody else', () => {
    const approval = approvalBy(person('slack', 'U3'));
    expect(canReject(CONFIG, approval, person('slack', 'U1'))).toBe(true);
    expect(canReject(CONFIG, approval, person('slack', 'U3'))).toBe(true);
    expect(canReject(CONFIG, approval, person('slack', 'U4'))).toBe(false);
  });

  it('knows whether anyone besides the requester could approve', () => {
    expect(hasOtherApprover(CONFIG, person('slack', 'U1'))).toBe(true);
    const lone = { ...CONFIG, approvers: ['slack:U1'] };
    expect(hasOtherApprover(lone, person('slack', 'U1'))).toBe(false);
    expect(hasOtherApprover({ ...CONFIG, approvers: [] }, person('slack', 'U1'))).toBe(false);
  });
});
