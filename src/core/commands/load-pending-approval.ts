import type { CoreDeps } from '../create-core.js';
import { loadEnvironments } from '../load-environments.js';
import type { Approval, Environment, Reply } from '../types/index.js';
import { alreadyResolvedReply, expiredReply } from './approval-messages.js';
import { userErrorReply } from './user-error.js';

export type PendingApproval = { approval: Approval; environment: Environment };

// Approve and reject share these checks: a request is answered once, and only before it expires.
export async function loadPendingApproval(
  deps: CoreDeps,
  approvalId: string,
  fromButton: boolean,
): Promise<PendingApproval | Reply> {
  const approval = await deps.store.getApproval(approvalId);
  if (!approval) {
    return userErrorReply(
      `No approval request ${approvalId}`,
      'Check the ID in the request message.',
    );
  }
  if (approval.status !== 'pending') return alreadyResolvedReply(approval);

  const environment = await environmentFor(deps, approval.environmentKey);
  const now = deps.clock.now();
  if (now.getTime() >= approval.expiresAt.getTime()) {
    await deps.store.resolveApproval(approval.id, 'expired', null, now);
    return expiredReply(approval, environment.name, fromButton);
  }
  return { approval, environment };
}

// The request stores only the key; the name comes from Flagsmith so messages read naturally.
async function environmentFor(deps: CoreDeps, key: string): Promise<Environment> {
  const environments = await loadEnvironments(deps.flags, deps.config.productionEnvironments);
  // An environment deleted since the request was made still has its key to show.
  return environments.find((env) => env.key === key) ?? { name: key, key, isProduction: true };
}
