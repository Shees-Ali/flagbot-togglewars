import type { CoreDeps } from '../create-core.js';
import { canReject, userKey } from '../permissions.js';
import type { Actor, Reply } from '../types/index.js';
import { alreadyResolvedReply, rejectedReply } from './approval-messages.js';
import { isReply } from './is-reply.js';
import { loadPendingApproval } from './load-pending-approval.js';
import { userErrorReply } from './user-error.js';

// Closes a request without touching Flagsmith; nothing changes, so nothing goes in the audit log.
export async function rejectReply(
  deps: CoreDeps,
  actor: Actor,
  approvalId: string,
  fromButton: boolean,
): Promise<Reply> {
  if (!approvalId) {
    return userErrorReply('Usage: `reject <id>`', 'The ID is in the approval request message.');
  }
  const pending = await loadPendingApproval(deps, approvalId, fromButton);
  if (isReply(pending)) return pending;
  const { approval, environment } = pending;
  if (!canReject(deps.config, approval, actor)) {
    return userErrorReply(
      'Only approvers or the requester can reject this',
      `Your ID is ${userKey(actor)}. Approvers are listed in FLAGBOT_APPROVERS.`,
    );
  }

  const at = deps.clock.now();
  const claimed = await deps.store.resolveApproval(approval.id, 'rejected', actor, at);
  if (!claimed)
    return alreadyResolvedReply((await deps.store.getApproval(approval.id)) ?? approval);
  return rejectedReply(approval, environment.name, actor, at, fromButton);
}
