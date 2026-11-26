import type { FlagsPort } from '../../ports/index.js';
import { closestNames } from '../closest-names.js';
import { loadEnvironments } from '../load-environments.js';
import type { CoreConfig, Environment, Flag, FlagState, Reply } from '../types/index.js';
import { userErrorReply } from './user-error.js';

const SUGGESTION_LIMIT = 5;
const PREFIX_LENGTH = 3;
// Flagsmith's largest page, so one call covers most projects.
const CANDIDATE_LIMIT = 100;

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

// A near miss is usually a typo, so offer the closest names instead of a dead end.
async function flagNotFoundReply(flags: FlagsPort, flagName: string): Promise<Reply> {
  // Flagsmith only matches substrings, so search by the start of the name and rank the results here.
  const candidates = await flags.searchFlags(flagName.slice(0, PREFIX_LENGTH), CANDIDATE_LIMIT);
  const similar = closestNames(
    flagName,
    candidates.map((flag) => flag.name),
    SUGGESTION_LIMIT,
  );
  const hint =
    similar.length > 0
      ? `Did you mean: ${similar.join(', ')}?`
      : 'Try `search <text>` to find a name.';
  return userErrorReply(`No flag named ${flagName}`, hint);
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
