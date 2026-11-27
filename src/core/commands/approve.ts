import { applyChange } from '../apply-change.js';
import type { CoreDeps } from '../create-core.js';
import { canApprove, isRequester, userKey } from '../permissions.js';
import type { Actor, Approval, Reply } from '../types/index.js';
import { alreadyResolvedReply, approvedReply } from './approval-messages.js';
import { isReply } from './is-reply.js';
import { loadPendingApproval } from './load-pending-approval.js';
import { userErrorReply } from './user-error.js';

// The second person's yes: re-reads Flagsmith, turns the flag on, and records both people.
export async function approveReply(
  deps: CoreDeps,
  actor: Actor,
  approvalId: string,
  fromButton: boolean,
): Promise<Reply> {
  if (!approvalId) {
    return userErrorReply('Usage: `approve <id>`', 'The ID is in the approval request message.');
  }
  const pending = await loadPendingApproval(deps, approvalId, fromButton);
  if (isReply(pending)) return pending;
  const { approval, environment } = pending;
  if (!canApprove(deps.config, approval, actor)) return refusal(approval, actor);

  const at = deps.clock.now();
  // Claim the request before touching Flagsmith, so two quick clicks can never both change the flag.
  const claimed = await deps.store.resolveApproval(approval.id, 'approved', actor, at);
  if (!claimed)
    return alreadyResolvedReply((await deps.store.getApproval(approval.id)) ?? approval);

  const state = await deps.flags.getState(approval.flagId, approval.environmentKey);
  if (!state) {
    return userErrorReply(
      `${approval.flagName} has no state in ${environment.name}`,
      'Check the flag in the Flagsmith dashboard.',
    );
  }
  const details = {
    approval,
    environmentName: environment.name,
    approver: actor,
    at,
    fromButton,
    dashboardUrl: deps.config.dashboardUrl,
  };
  if (state.enabled) return approvedReply({ ...details, result: null });

  const flag = { id: approval.flagId, name: approval.flagName, description: '' };
  const result = await applyChange(deps, {
    target: { flag, environment, state },
    enabled: true,
    actor: approval.requestedBy,
    approver: actor,
    reason: null,
  });
  return approvedReply({ ...details, result });
}

// Private, and the request stays open, so a real approver can still answer it.
function refusal(approval: Approval, actor: Actor): Reply {
  if (isRequester(approval, actor)) {
    return userErrorReply(
      "You can't approve your own request",
      'Another approver has to, so two people see every production change.',
    );
  }
  return userErrorReply(
    'Only approvers can approve',
    `Your ID is ${userKey(actor)}. Ask whoever runs Flagbot to add it to FLAGBOT_APPROVERS.`,
  );
}
