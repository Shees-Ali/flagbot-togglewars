import { App } from '@microsoft/teams.apps';
import { ConfigError, type TeamsConfig } from '../../config/load-config.js';
import type { Core } from '../../core/create-core.js';
import type { ChatPort } from '../../ports/index.js';
import { cardMessage } from './card-message.js';
import { createTeamsChat } from './create-teams-chat.js';
import { handleCardAction } from './handle-card-action.js';
import { handleMessage } from './handle-message.js';
import { logFailure } from './log-failure.js';
import { createServiceUrls } from './service-urls.js';

export type TeamsAdapter = {
  start(core: Core): Promise<void>;
  stop(): Promise<void>;
  readonly endpoint: string;
  // For notifications; reaches a conversation in the Playground only after it has messaged Flagbot.
  chat: ChatPort;
};

// Runs Flagbot in Teams: Teams (or Agents Playground) posts to our /api/messages endpoint.
export function createTeamsAdapter(config: TeamsConfig): TeamsAdapter {
  const app = new App({
    // Passed explicitly so the SDK never falls back to reading credentials from the environment.
    ...(config.mode === 'microsoft'
      ? { clientId: config.clientId, clientSecret: config.clientSecret, tenantId: config.tenantId }
      : { dangerouslyAllowUnauthenticatedRequests: true }),
    activity: { mentions: { stripText: true } },
  });
  const serviceUrls = createServiceUrls();
  let startError: Error | null = null;
  let started = false;

  return {
    endpoint: `http://localhost:${config.port}/api/messages`,
    async start(core) {
      app.on('message', ({ activity, send }) => {
        serviceUrls.remember(activity.conversation.id, activity.serviceUrl);
        return handleMessage(core, { activity, send });
      });
      app.on('card.action', ({ activity, api }) => {
        serviceUrls.remember(activity.conversation.id, activity.serviceUrl);
        return handleCardAction(core, {
          activity,
          replaceCardForEveryone: (card) =>
            activity.replyToId
              ? api.conversations
                  .activities(activity.conversation.id)
                  .update(activity.replyToId, cardMessage(card))
              : Promise.resolve(),
        });
      });
      // The SDK reports start-up failures (like a busy port) as events instead of throwing.
      app.event('error', ({ error }) => {
        if (!started) startError = error;
        else logFailure('app', error);
      });
      await app.start(config.port);
      if (startError) throw explainStartError(startError, config.port);
      started = true;
    },
    async stop() {
      await app.stop();
    },
    // app.send() needs real credentials, so this goes through the API client, which also works locally.
    chat: createTeamsChat(
      (serviceUrl, conversationId, activity) =>
        (serviceUrl ? app.api.clone({ serviceUrl }) : app.api).conversations
          .activities(conversationId)
          .create(activity),
      serviceUrls,
    ),
  };
}

// A busy port is a setup mistake worth a one-line message; anything else is a real failure.
function explainStartError(error: Error, port: number): Error {
  if ('code' in error && error.code === 'EADDRINUSE') {
    return new ConfigError(
      `Port ${port} is already in use. Stop the other program or set TEAMS_PORT.`,
    );
  }
  return error;
}
