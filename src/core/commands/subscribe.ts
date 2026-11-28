import type { CoreDeps } from '../create-core.js';
import { loadEnvironments } from '../load-environments.js';
import type { ParsedCommand } from '../parse-command.js';
import type { Place, Reply } from '../types/index.js';
import { environmentOrReply } from './environment-or-reply.js';
import { flagNotFoundReply } from './flag-not-found.js';
import { isReply } from './is-reply.js';
import { userErrorReply } from './user-error.js';

// '*' stands for every flag in the environment.
export const ALL_FLAGS = '*';

const USAGE = 'Usage: `subscribe <flag or *> <env>`';
const EXAMPLE = 'For example: `subscribe checkout production`, or `subscribe * production`.';

// Anyone may subscribe: it only reads, and the channel sees that it was set up.
export async function subscribeReply(
  deps: Pick<CoreDeps, 'flags' | 'store' | 'config'>,
  place: Place,
  command: ParsedCommand,
): Promise<Reply> {
  const [flagName, environmentName] = command.words;
  if (!flagName || !environmentName) return userErrorReply(USAGE, EXAMPLE);

  const environments = await loadEnvironments(deps.flags, deps.config.productionEnvironments);
  const environment = environmentOrReply(environments, environmentName);
  if (isReply(environment)) return environment;

  // Stored under Flagsmith's own spelling, because webhooks name the flag exactly as Flagsmith does.
  const name = flagName === ALL_FLAGS ? ALL_FLAGS : (await deps.flags.findFlag(flagName))?.name;
  if (!name) return flagNotFoundReply(deps.flags, flagName);

  await deps.store.addSubscription({ flagName: name, environmentKey: environment.key, place });
  return subscribedReply(name, environment.name);
}

function subscribedReply(flagName: string, environmentName: string): Reply {
  const what = flagName === ALL_FLAGS ? 'every flag' : flagName;
  return {
    visibility: 'channel',
    replaceOriginal: false,
    message: {
      tone: 'success',
      title: `Changes to ${what} in ${environmentName} will be posted here`,
      text: 'This covers changes from the Flagsmith dashboard and from chat.',
      fields: [],
      buttons: [],
    },
  };
}
