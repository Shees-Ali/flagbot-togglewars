import { applyChange } from '../apply-change.js';
import type { CoreDeps } from '../create-core.js';
import type { ParsedCommand } from '../parse-command.js';
import { isOperator } from '../permissions.js';
import { readReason } from '../read-reason.js';
import type { Actor, Reply } from '../types/index.js';
import { alreadySetReply, notOperatorReply, turnedOffReply } from './change-messages.js';
import { isReply } from './is-reply.js';
import { resolveTarget } from './resolve-target.js';
import { userErrorReply } from './user-error.js';

const USAGE = 'Usage: `off <flag> <env> <reason>`';
const EXAMPLE = 'For example: `off checkout production checkout errors since 10:00`.';

// The kill switch: immediate for any operator, in any environment, but never without a reason.
export async function offReply(
  deps: CoreDeps,
  actor: Actor,
  command: ParsedCommand,
): Promise<Reply> {
  const [flagName, environmentName] = command.words;
  if (!flagName || !environmentName) return userErrorReply(USAGE, EXAMPLE);
  const reason = readReason(command.rest);
  if (!reason) return userErrorReply('A reason is required to turn a flag off', EXAMPLE);
  if (!isOperator(deps.config, actor)) return notOperatorReply(actor, 'off');

  const target = await resolveTarget(deps, flagName, environmentName);
  if (isReply(target)) return target;
  if (!target.state.enabled) return alreadySetReply(target);

  const result = await applyChange(deps, { target, enabled: false, actor, approver: null, reason });
  return turnedOffReply(target, actor, reason, result, deps.config.dashboardUrl);
}
