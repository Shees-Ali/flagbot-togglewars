import { App, type BlockAction, type ButtonAction } from '@slack/bolt';
import { ConfigError, type SlackConfig } from '../../config/load-config.js';
import type { Core } from '../../core/create-core.js';
import type { ChatPort } from '../../ports/index.js';
import { BUTTON_ACTION_PATTERN } from './action-ids.js';
import { handleButtonClick } from './handle-button-click.js';
import { handleSlashCommand } from './handle-slash-command.js';
import { logFailure } from './log-failure.js';
import { postToPlace } from './post-to-place.js';

// Slack's answers to a wrong, revoked or swapped token.
const TOKEN_ERRORS = [
  'invalid_auth',
  'not_authed',
  'account_inactive',
  'token_revoked',
  'not_allowed_token_type',
];

export type SlackAdapter = {
  start(core: Core): Promise<void>;
  stop(): Promise<void>;
  // For notifications; usable once start() has finished.
  chat: ChatPort;
};

// Runs Flagbot in Slack over Socket Mode: the bot connects out, so no public URL is needed.
export function createSlackAdapter(config: SlackConfig): SlackAdapter {
  // Deferred so a bad bot token fails inside start(), where we can name the .env key to fix.
  const app = new App({
    token: config.botToken,
    appToken: config.appToken,
    socketMode: true,
    deferInitialization: true,
  });

  return {
    async start(core) {
      app.command('/flag', (args) => handleSlashCommand(core, args));
      app.action<BlockAction<ButtonAction>>(BUTTON_ACTION_PATTERN, (args) =>
        handleButtonClick(core, args),
      );
      app.error(async (error) => logFailure('listener', error));
      await explainTokenErrors(
        () => app.init(),
        'SLACK_BOT_TOKEN',
        'Copy the Bot User OAuth Token (starts xoxb-) again from OAuth & Permissions, and reinstall the app if you changed scopes.',
      );
      await explainTokenErrors(
        () => app.start(),
        'SLACK_APP_TOKEN',
        'Generate an App-Level Token with the connections:write scope under Basic Information (starts xapp-).',
      );
    },
    async stop() {
      await app.stop();
    },
    chat: {
      post: (place, message) => postToPlace(app.client, place, message),
    },
  };
}

// Turns Slack's token errors into a one-line setup message; anything else is a real failure.
async function explainTokenErrors(step: () => Promise<unknown>, key: string, fix: string) {
  try {
    await step();
  } catch (error) {
    if (!isTokenError(error)) throw error;
    throw new ConfigError(`Slack rejected ${key}. ${fix}`);
  }
}

function isTokenError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return TOKEN_ERRORS.some((code) => message.includes(code));
}
