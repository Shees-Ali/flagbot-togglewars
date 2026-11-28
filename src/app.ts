// Loads .env into process.env before anything reads it.
import 'dotenv/config';
import { createFlagsmithFlags } from './adapters/flagsmith/create-flagsmith-flags.js';
import { createWebhookReceiver } from './adapters/flagsmith/create-webhook-receiver.js';
import { createEnvironmentKeys } from './adapters/flagsmith/environment-keys.js';
import { createFlagsmithHttp } from './adapters/flagsmith/flagsmith-http.js';
import { FlagsmithError } from './adapters/flagsmith/flagsmith-error.js';
import { createSlackAdapter } from './adapters/slack/create-slack-adapter.js';
import { createTeamsAdapter } from './adapters/teams/create-teams-adapter.js';
import { createSqliteStore } from './adapters/storage/create-sqlite-store.js';
import { openDatabase } from './adapters/storage/open-database.js';
import { ConfigError, loadConfig, type FlagsmithConfig } from './config/load-config.js';
import { createCore } from './core/create-core.js';

// Starts Flagbot: read config, build adapters, connect them to the core.
async function main(): Promise<void> {
  const config = loadConfig(process.env);
  const platforms = [config.slack && 'Slack', config.teams && 'Teams'].filter(Boolean);
  // Log only which platforms are on, never the keys themselves.
  console.log(`Flagbot starting with: ${platforms.join(' and ')}`);

  const flags = createFlagsmithFlags(config.flagsmith);
  // Checking the connection now turns a wrong URL or key into a clear message at start-up.
  const environments = await flags.listEnvironments();
  console.log(`Connected to Flagsmith: ${environments.map((env) => env.name).join(', ')}`);

  const db = openDatabase(config.storage.databasePath);
  console.log(`Storage ready at ${config.storage.databasePath}`);

  const slack = config.slack ? createSlackAdapter(config.slack) : null;
  const teams = config.teams ? createTeamsAdapter(config.teams) : null;
  const webhooks = createWebhooks(config.flagsmith);

  const core = createCore({
    flags,
    store: createSqliteStore(db),
    chats: {
      ...(slack ? { slack: slack.chat } : {}),
      ...(teams ? { teams: teams.chat } : {}),
    },
    clock: { now: () => new Date() },
    config: config.core,
  });

  if (slack) {
    await slack.start(core);
    console.log('Slack connected over Socket Mode. Try /flag help in any channel.');
  }
  if (teams) {
    await teams.start(core);
    console.log(`Teams listening on ${teams.endpoint}. Try @Flagbot help.`);
  }
  if (webhooks) {
    webhooks.onFlagChanged((event) => core.handleFlagChanged(event));
    await webhooks.start();
    console.log(`Listening for Flagsmith webhooks on ${webhooks.url}.`);
  } else {
    console.log('Flag change notifications are off. Set FLAGSMITH_WEBHOOK_SECRET to turn them on.');
  }
  stopOnSignal(async () => {
    await webhooks?.stop();
    await slack?.stop();
    await teams?.stop();
    db.close();
  });
}

// Without a secret anyone could post fake changes, so no secret means no receiver.
function createWebhooks(config: FlagsmithConfig) {
  if (!config.webhookSecret) return null;
  return createWebhookReceiver({
    port: config.webhookPort,
    secret: config.webhookSecret,
    environmentKeys: createEnvironmentKeys(createFlagsmithHttp(config), config.projectId),
  });
}

// Docker stop and Ctrl+C close the Slack connection, the Teams server and the database cleanly instead of dropping them.
function stopOnSignal(stop: () => Promise<void>): void {
  for (const signal of ['SIGINT', 'SIGTERM'] as const) {
    process.once(signal, () => {
      stop().finally(() => process.exit(0));
    });
  }
}

// Setup mistakes get a one-line message; anything else is a real bug and should crash loudly.
main().catch((error: unknown) => {
  if (error instanceof ConfigError) console.error(`Config problem: ${error.message}`);
  else if (error instanceof FlagsmithError) console.error(`Flagsmith problem: ${error.message}`);
  else throw error;
  // exitCode, not exit(): exiting mid-request crashes Node on Windows with a libuv assertion.
  process.exitCode = 1;
});
