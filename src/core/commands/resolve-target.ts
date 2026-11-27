import type { CoreDeps } from '../create-core.js';
import { findEnvironment } from '../find-environment.js';
import { loadEnvironments } from '../load-environments.js';
import type { Environment, Flag, FlagState, Reply } from '../types/index.js';
import { flagNotFoundReply } from './flag-not-found.js';
import { userErrorReply } from './user-error.js';

// The flag and environment a change is about, with the state as Flagsmith has it right now.
export type Target = { flag: Flag; environment: Environment; state: FlagState };

// Reads state fresh on every call: webhooks are not retried, so only Flagsmith knows the truth.
export async function resolveTarget(
  deps: Pick<CoreDeps, 'flags' | 'config'>,
  flagName: string,
  environmentName: string,
): Promise<Target | Reply> {
  const [flag, environments] = await Promise.all([
    deps.flags.findFlag(flagName),
    loadEnvironments(deps.flags, deps.config.productionEnvironments),
  ]);
  if (!flag) return flagNotFoundReply(deps.flags, flagName);

  const environment = findEnvironment(environments, environmentName);
  if (!environment) {
    const names = environments.map((env) => env.name).join(', ');
    return userErrorReply(`No environment named ${environmentName}`, `Flagsmith has: ${names}.`);
  }

  const state = await deps.flags.getState(flag.id, environment.key);
  if (!state) {
    return userErrorReply(
      `${flag.name} has no state in ${environment.name}`,
      'Check the flag in the Flagsmith dashboard.',
    );
  }
  return { flag, environment, state };
}

// Tells a found target apart from an error reply.
export function isReply(value: Target | Reply): value is Reply {
  return 'visibility' in value;
}
