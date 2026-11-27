import type { FlagsPort } from '../../ports/index.js';
import { loadEnvironments } from '../load-environments.js';
import type { CoreConfig, Environment, Flag, FlagState, Reply } from '../types/index.js';
import { flagNotFoundReply } from './flag-not-found.js';
import { userErrorReply } from './user-error.js';

// Shows one flag in every environment, read fresh from Flagsmith each time.
export async function statusReply(
  flags: FlagsPort,
  config: CoreConfig,
  flagName: string,
): Promise<Reply> {
  if (!flagName)
    return userErrorReply('Usage: `status <flag>`', 'Try `search <text>` to find a name.');
  const flag = await flags.findFlag(flagName);
  if (!flag) return flagNotFoundReply(flags, flagName);

  const [states, environments] = await Promise.all([
    flags.getStates(flag.id),
    loadEnvironments(flags, config.productionEnvironments),
  ]);
  return foundReply(flag, environments, states, config.dashboardUrl);
}

function foundReply(
  flag: Flag,
  environments: Environment[],
  states: FlagState[],
  dashboardUrl: string,
): Reply {
  return {
    visibility: 'private',
    replaceOriginal: false,
    message: {
      tone: 'info',
      title: flag.name,
      ...(flag.description ? { text: flag.description } : {}),
      fields: environments.map((env) => ({
        label: env.isProduction ? `${env.name} (production)` : env.name,
        value: describeState(states.find((state) => state.environmentKey === env.key)),
      })),
      buttons: [],
      link: { label: 'Open in Flagsmith', url: dashboardUrl },
    },
  };
}

// e.g. "on · value: blue"; an environment Flagsmith has no state for shows "not set".
function describeState(state: FlagState | undefined): string {
  if (!state) return 'not set';
  const onOff = state.enabled ? 'on' : 'off';
  return state.value === null ? onOff : `${onOff} · value: ${state.value}`;
}
