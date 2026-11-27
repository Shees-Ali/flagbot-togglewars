import type { Target } from './commands/resolve-target.js';
import type { CoreDeps } from './create-core.js';
import type { Actor } from './types/index.js';

export type Change = {
  target: Target;
  enabled: boolean;
  // Who asked for the change; for an approved request, the requester.
  actor: Actor;
  approver: Actor | null;
  reason: string | null;
};

export type ChangeResult = { before: boolean; after: boolean; at: Date };

// Every flag change goes through here, so none can skip the audit log.
export async function applyChange(
  deps: Pick<CoreDeps, 'flags' | 'store' | 'clock'>,
  change: Change,
): Promise<ChangeResult> {
  const { target } = change;
  // setEnabled reads the state back after the PATCH, so after is what Flagsmith really has now.
  const updated = await deps.flags.setEnabled(
    target.environment.key,
    target.state.featureStateId,
    change.enabled,
  );
  const result = { before: target.state.enabled, after: updated.enabled, at: deps.clock.now() };
  await deps.store.appendAudit({
    at: result.at,
    actor: change.actor,
    approver: change.approver,
    action: change.enabled ? 'on' : 'off',
    flagName: target.flag.name,
    environmentKey: target.environment.key,
    before: result.before,
    after: result.after,
    reason: change.reason,
  });
  return result;
}
