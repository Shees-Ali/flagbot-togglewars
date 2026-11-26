// Loads .env into process.env before anything reads it.
import 'dotenv/config';
import { createFlagsmithFlags } from './adapters/flagsmith/create-flagsmith-flags.js';
import { FlagsmithError } from './adapters/flagsmith/flagsmith-error.js';
import { createSlackAdapter } from './adapters/slack/create-slack-adapter.js';
import { ConfigError, loadConfig } from './config/load-config.js';
import { createCore } from './core/create-core.js';
import type { StorePort } from './ports/index.js';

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

  const slack = config.slack ? createSlackAdapter(config.slack) : null;

  // TODO(Shees): replace the store placeholder with the storage adapter.
  const core = createCore({
    flags,
    store: notBuiltYet<StorePort>('Storage adapter'),
    chats: {},
    clock: { now: () => new Date() },
    config: config.core,
  });

  // TODO(partner): start the Teams adapter when its config is present.
  if (slack) {
    await slack.start(core);
    console.log('Slack connected over Socket Mode. Try /flag help in any channel.');
  }
  stopOnSignal(async () => {
    await slack?.stop();
  });
}

// Placeholder so `help` works before the real adapters land: any call fails with a clear message.
function notBuiltYet<T extends object>(name: string): T {
  const fail = () => Promise.reject(new Error(`${name} is not built yet`));
  return new Proxy({} as T, { get: () => fail });
}

// Docker stop and Ctrl+C close the Slack connection cleanly instead of dropping it.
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
