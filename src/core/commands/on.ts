import { applyChange } from '../apply-change.js';
import type { CoreDeps } from '../create-core.js';
import type { ParsedCommand } from '../parse-command.js';
import { isOperator } from '../permissions.js';
import type { Actor, Place, Reply } from '../types/index.js';
import { alreadySetReply, notOperatorReply, turnedOnReply } from './change-messages.js';
import { isReply } from './is-reply.js';
import { requestApproval } from './request-approval.js';
import { resolveTarget } from './resolve-target.js';
import { userErrorReply } from './user-error.js';

const USAGE = 'Usage: `on <flag> <env>`';
const EXAMPLE = 'For example: `on checkout dev`.';

// Non-production changes happen right away; production always waits for a second person.
export async function onReply(
  deps: CoreDeps,
  actor: Actor,
  place: Place,
  command: ParsedCommand,
): Promise<Reply> {
  const [flagName, environmentName] = command.words;
  if (!flagName || !environmentName) return userErrorReply(USAGE, EXAMPLE);
  if (!isOperator(deps.config, actor)) return notOperatorReply(actor, 'on');

  const target = await resolveTarget(deps, flagName, environmentName);
  if (isReply(target)) return target;
  if (target.state.enabled) return alreadySetReply(target);
  if (target.environment.isProduction) return requestApproval(deps, actor, place, target);

  const result = await applyChange(deps, {
    target,
    enabled: true,
    actor,
    approver: null,
    reason: null,
  });
  return turnedOnReply(target, actor, result, deps.config.dashboardUrl);
}
