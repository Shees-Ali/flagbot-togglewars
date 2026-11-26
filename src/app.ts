// Loads .env into process.env before anything reads it.
import 'dotenv/config';
import { ConfigError, loadConfig } from './config/load-config.js';

// Starts Flagbot: read config, build adapters, connect them to the core.
function main(): void {
  const config = loadConfig(process.env);
  const platforms = [config.slack && 'Slack', config.teams && 'Teams'].filter(Boolean);
  // Log only which platforms are on, never the keys themselves.
  console.log(`Flagbot starting with: ${platforms.join(' and ')}`);
  // TODO(Shees): build the Flagsmith adapter, storage adapter and core here.
  // TODO(partner): start the Slack and Teams adapters when their config is present.
}

// Setup mistakes get a one-line message; anything else is a real bug and should crash loudly.
try {
  main();
} catch (error) {
  if (!(error instanceof ConfigError)) throw error;
  console.error(`Config problem: ${error.message}`);
  process.exit(1);
}
