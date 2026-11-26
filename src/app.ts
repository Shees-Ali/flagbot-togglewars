// Loads .env into process.env before anything reads it.
import 'dotenv/config';
import { createFlagsmithFlags } from './adapters/flagsmith/create-flagsmith-flags.js';
import { FlagsmithError } from './adapters/flagsmith/flagsmith-error.js';
import { ConfigError, loadConfig } from './config/load-config.js';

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

  // TODO(Shees): build the storage adapter and pass flags and store to createCore here.
  // TODO(partner): start the Slack and Teams adapters when their config is present.
}

// Setup mistakes get a one-line message; anything else is a real bug and should crash loudly.
main().catch((error: unknown) => {
  if (error instanceof ConfigError) console.error(`Config problem: ${error.message}`);
  else if (error instanceof FlagsmithError) console.error(`Flagsmith problem: ${error.message}`);
  else throw error;
  process.exit(1);
});
