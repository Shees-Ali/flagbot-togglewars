import type { CoreDeps } from '../create-core.js';
import { hasOtherApprover } from '../permissions.js';
import type { Actor, Place, Reply } from '../types/index.js';
import { approvalRequestReply } from './approval-messages.js';
import type { Target } from './resolve-target.js';
import { userErrorReply } from './user-error.js';

const MINUTE_MS = 60_000;

// Production never changes on one person's word: this only records the request and shows the buttons.
export async function requestApproval(
  deps: CoreDeps,
  actor: Actor,
  place: Place,
  target: Target,
): Promise<Reply> {
  if (!hasOtherApprover(deps.config, actor)) {
    return userErrorReply(
      'No one else can approve this',
      'Production needs a second person. Add another ID to FLAGBOT_APPROVERS, then restart Flagbot.',
    );
  }
  const now = deps.clock.now();
  const approval = await deps.store.createApproval({
    flagId: target.flag.id,
    flagName: target.flag.name,
    environmentKey: target.environment.key,
    requestedBy: actor,
    place,
    createdAt: now,
    expiresAt: new Date(now.getTime() + deps.config.approvalTtlMinutes * MINUTE_MS),
  });
  return approvalRequestReply(approval, target.environment.name);
}
