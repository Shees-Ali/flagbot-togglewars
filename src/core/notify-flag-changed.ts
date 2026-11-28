import type { ChatPort } from '../ports/index.js';
import { flagChangedMessage } from './commands/flag-changed-message.js';
import type { CoreDeps } from './create-core.js';
import type { FlagChangedEvent, NeutralMessage, Place } from './types/index.js';

// Posts a Flagsmith change to every place subscribed to that flag (or to '*') in that environment.
export async function notifyFlagChanged(
  deps: Pick<CoreDeps, 'flags' | 'store' | 'chats' | 'config'>,
  event: FlagChangedEvent,
): Promise<void> {
  const places = await deps.store.findSubscribers(event.flagName, event.environmentKey);
  if (places.length === 0) return;

  // Webhooks name the environment by key; people know it by name.
  const environments = await deps.flags.listEnvironments();
  const environmentName =
    environments.find((env) => env.key === event.environmentKey)?.name ?? event.environmentKey;
  const message = flagChangedMessage(event, environmentName, deps.config.dashboardUrl);

  // One unreachable channel must not stop the others from hearing about the change.
  const results = await Promise.allSettled(
    places.map((place) => postTo(deps.chats, place, message)),
  );
  const failures = results.flatMap((result, index) =>
    result.status === 'rejected' ? [describeFailure(places[index], result.reason)] : [],
  );
  if (failures.length > 0) {
    // The reasons go in the message itself, because a log line shows only an error's message and stack.
    throw new AggregateError(
      failures,
      `Posted a flag change to ${places.length - failures.length} of ${places.length} places. ${failures.join('; ')}`,
    );
  }
}

// Names the place, so whoever reads the log knows which channel or chat to fix.
function describeFailure(place: Place | undefined, reason: unknown): string {
  const where = place ? `${place.platform} ${place.conversationId}` : 'unknown place';
  return `${where}: ${reason instanceof Error ? reason.message : String(reason)}`;
}

// A place on a platform that is turned off now (e.g. Teams removed from .env) is skipped.
async function postTo(
  chats: Partial<Record<Place['platform'], ChatPort>>,
  place: Place,
  message: NeutralMessage,
): Promise<void> {
  await chats[place.platform]?.post(place, message);
}
