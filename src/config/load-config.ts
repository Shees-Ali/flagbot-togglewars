import type { CoreConfig } from '../core/types/index.js';

// How to reach the Flagsmith Admin API.
export type FlagsmithConfig = {
  apiUrl: string;
  apiKey: string;
  projectId: number;
  webhookSecret: string | null;
  // Where Flagbot listens for Flagsmith webhooks; only used when webhookSecret is set.
  webhookPort: number;
};

export type SlackConfig = { appToken: string; botToken: string };

// local is Agents Playground with no sign-in; microsoft is a real bot registration.
export type TeamsConfig = { port: number } & (
  | { mode: 'local' }
  | { mode: 'microsoft'; clientId: string; clientSecret: string; tenantId: string }
);

// Where the SQLite file lives; in Docker this points into a volume so data survives restarts.
export type StorageConfig = { databasePath: string };

// A platform is null when its keys are not set, meaning that platform is turned off.
export type AppConfig = {
  flagsmith: FlagsmithConfig;
  slack: SlackConfig | null;
  teams: TeamsConfig | null;
  storage: StorageConfig;
  core: CoreConfig;
};

// Same shape as process.env, so tests can pass a plain object.
type Env = Record<string, string | undefined>;

// Thrown for setup mistakes, so app.ts can print a clear message instead of a stack trace.
export class ConfigError extends Error {}

// Reads .env values into typed config and fails early with the exact keys to fix.
export function loadConfig(env: Env): AppConfig {
  // Flagsmith is required whichever chat platforms are used.
  const missing = ['FLAGSMITH_API_URL', 'FLAGSMITH_API_KEY', 'FLAGSMITH_PROJECT_ID'].filter(
    (key) => !read(env, key),
  );
  if (missing.length > 0) throw new ConfigError(`Missing in .env: ${missing.join(', ')}`);

  const slack = loadPlatform(env, 'Slack', ['SLACK_APP_TOKEN', 'SLACK_BOT_TOKEN'], (get) => ({
    appToken: get('SLACK_APP_TOKEN'),
    botToken: get('SLACK_BOT_TOKEN'),
  }));
  const teams = loadTeams(env);
  if (!slack && !teams) {
    throw new ConfigError(
      'No chat platform set up. Set SLACK_APP_TOKEN and SLACK_BOT_TOKEN, or CLIENT_ID, CLIENT_SECRET and TENANT_ID for Teams (or TEAMS_LOCAL=true for Agents Playground).',
    );
  }

  return {
    flagsmith: {
      apiUrl: required(env, 'FLAGSMITH_API_URL').replace(/\/+$/, ''),
      apiKey: required(env, 'FLAGSMITH_API_KEY'),
      projectId: positiveInteger(env, 'FLAGSMITH_PROJECT_ID'),
      webhookSecret: read(env, 'FLAGSMITH_WEBHOOK_SECRET') ?? null,
      webhookPort: read(env, 'FLAGBOT_WEBHOOK_PORT')
        ? portNumber(env, 'FLAGBOT_WEBHOOK_PORT')
        : DEFAULT_WEBHOOK_PORT,
    },
    slack,
    teams,
    storage: { databasePath: read(env, 'FLAGBOT_DATABASE_PATH') ?? './data/flagbot.sqlite' },
    core: {
      productionEnvironments: list(env, 'FLAGBOT_PRODUCTION_ENVIRONMENTS', ['production']),
      operators: userList(env, 'FLAGBOT_OPERATORS'),
      approvers: userList(env, 'FLAGBOT_APPROVERS'),
      approvalTtlMinutes: read(env, 'FLAGBOT_APPROVAL_TTL_MINUTES')
        ? positiveInteger(env, 'FLAGBOT_APPROVAL_TTL_MINUTES')
        : 30,
      dashboardUrl: (read(env, 'FLAGSMITH_DASHBOARD_URL') ?? 'http://localhost:8000').replace(
        /\/+$/,
        '',
      ),
    },
  };
}

const TEAMS_KEYS = ['CLIENT_ID', 'CLIENT_SECRET', 'TENANT_ID'];
const DEFAULT_TEAMS_PORT = 3978;
const DEFAULT_WEBHOOK_PORT = 3979;

// TEAMS_LOCAL turns off Teams sign-in checks, so it must never run next to real credentials.
function loadTeams(env: Env): TeamsConfig | null {
  const port = read(env, 'TEAMS_PORT') ? portNumber(env, 'TEAMS_PORT') : DEFAULT_TEAMS_PORT;
  if (flag(env, 'TEAMS_LOCAL')) {
    if (TEAMS_KEYS.some((key) => read(env, key))) {
      throw new ConfigError(
        'TEAMS_LOCAL is for Agents Playground only; remove it when using real Teams credentials.',
      );
    }
    return { port, mode: 'local' };
  }
  const credentials = loadPlatform(env, 'Teams', TEAMS_KEYS, (get) => ({
    clientId: get('CLIENT_ID'),
    clientSecret: get('CLIENT_SECRET'),
    tenantId: get('TENANT_ID'),
  }));
  return credentials ? { port, mode: 'microsoft', ...credentials } : null;
}

// A platform is on only when all its keys are set; a half-filled one is a mistake worth reporting.
function loadPlatform<T>(
  env: Env,
  name: string,
  keys: string[],
  build: (get: (key: string) => string) => T,
): T | null {
  const missing = keys.filter((key) => !read(env, key));
  if (missing.length === keys.length) return null;
  if (missing.length > 0) {
    throw new ConfigError(`${name} is half set up. Missing in .env: ${missing.join(', ')}`);
  }
  return build((key) => required(env, key));
}

// Treats blank or whitespace-only values as not set.
function read(env: Env, key: string): string | undefined {
  const value = env[key]?.trim();
  return value ? value : undefined;
}

// Reads a key that must be there.
function required(env: Env, key: string): string {
  const value = read(env, key);
  if (!value) throw new ConfigError(`Missing in .env: ${key}`);
  return value;
}

// Reads a key that must be a whole number above zero, like a project ID.
function positiveInteger(env: Env, key: string): number {
  const value = Number(required(env, key));
  if (!Number.isInteger(value) || value <= 0)
    throw new ConfigError(`${key} must be a positive whole number`);
  return value;
}

// Only true or false, so a typo like TEAMS_LOCAL=ture fails instead of being read as false.
function flag(env: Env, key: string): boolean {
  const value = read(env, key)?.toLowerCase();
  if (value === undefined || value === 'false') return false;
  if (value === 'true') return true;
  throw new ConfigError(`${key} must be true or false`);
}

// Reads a TCP port, 1 to 65535.
function portNumber(env: Env, key: string): number {
  const value = positiveInteger(env, key);
  if (value > 65535) throw new ConfigError(`${key} must be a port number from 1 to 65535`);
  return value;
}

// A bare ID like U123 would never match anyone, so it fails at start-up instead of silently denying access.
function userList(env: Env, key: string): string[] {
  const users = list(env, key, []);
  const bare = users.find((user) => !/^(slack|teams):.+/.test(user));
  if (bare) {
    throw new ConfigError(
      `${key}: write ${bare} as platform:userId, e.g. slack:${bare}. Run /flag whoami to see yours.`,
    );
  }
  return users;
}

// Reads a comma-separated value, ignoring spaces and empty items.
function list(env: Env, key: string, fallback: string[]): string[] {
  const value = read(env, key);
  if (!value) return fallback;
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}
