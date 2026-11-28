import { describe, expect, it } from 'vitest';
import { ConfigError, loadConfig } from './load-config.js';

// The smallest set of keys for each part, mixed and matched per test.
const flagsmith = {
  FLAGSMITH_API_URL: 'http://localhost:8000/api/v1/',
  FLAGSMITH_API_KEY: 'test-key',
  FLAGSMITH_PROJECT_ID: '1',
};
const slack = { SLACK_APP_TOKEN: 'xapp-test', SLACK_BOT_TOKEN: 'xoxb-test' };
const teams = { CLIENT_ID: 'id', CLIENT_SECRET: 'secret', TENANT_ID: 'tenant' };

describe('loadConfig', () => {
  it('turns on only the platforms whose keys are set', () => {
    const config = loadConfig({ ...flagsmith, ...slack });
    expect(config.slack).not.toBeNull();
    expect(config.teams).toBeNull();
  });

  it('can run both platforms at once', () => {
    const config = loadConfig({ ...flagsmith, ...slack, ...teams });
    expect(config.slack).not.toBeNull();
    expect(config.teams).not.toBeNull();
  });

  it('refuses to start with no platform and says which keys to set', () => {
    expect(() => loadConfig(flagsmith)).toThrow(/SLACK_APP_TOKEN/);
  });

  it('reports a half set up platform', () => {
    expect(() => loadConfig({ ...flagsmith, SLACK_APP_TOKEN: 'xapp-test' })).toThrow(
      'Slack is half set up. Missing in .env: SLACK_BOT_TOKEN',
    );
  });

  it('turns Teams on with real credentials on port 3978 by default', () => {
    expect(loadConfig({ ...flagsmith, ...teams }).teams).toEqual({
      port: 3978,
      mode: 'microsoft',
      clientId: 'id',
      clientSecret: 'secret',
      tenantId: 'tenant',
    });
  });

  it('turns Teams on for Agents Playground with TEAMS_LOCAL and no credentials', () => {
    const config = loadConfig({ ...flagsmith, TEAMS_LOCAL: 'TRUE', TEAMS_PORT: '4000' });
    expect(config.teams).toEqual({ port: 4000, mode: 'local' });
  });

  it('refuses TEAMS_LOCAL next to any real Teams credential', () => {
    expect(() => loadConfig({ ...flagsmith, TEAMS_LOCAL: 'true', CLIENT_ID: 'id' })).toThrow(
      'TEAMS_LOCAL is for Agents Playground only',
    );
  });

  it('treats TEAMS_LOCAL=false as off and rejects anything but true or false', () => {
    expect(loadConfig({ ...flagsmith, ...slack, TEAMS_LOCAL: 'false' }).teams).toBeNull();
    expect(() => loadConfig({ ...flagsmith, TEAMS_LOCAL: 'yes' })).toThrow(
      'TEAMS_LOCAL must be true or false',
    );
  });

  it('rejects a TEAMS_PORT that is not a port number', () => {
    expect(() => loadConfig({ ...flagsmith, ...teams, TEAMS_PORT: '70000' })).toThrow(
      'TEAMS_PORT must be a port number',
    );
  });

  it('listens for webhooks on port 3979 unless FLAGBOT_WEBHOOK_PORT says otherwise', () => {
    expect(loadConfig({ ...flagsmith, ...slack }).flagsmith).toMatchObject({
      webhookSecret: null,
      webhookPort: 3979,
    });
    const custom = loadConfig({
      ...flagsmith,
      ...slack,
      FLAGSMITH_WEBHOOK_SECRET: 'abc',
      FLAGBOT_WEBHOOK_PORT: '4100',
    });
    expect(custom.flagsmith).toMatchObject({ webhookSecret: 'abc', webhookPort: 4100 });
  });

  it('lists missing Flagsmith keys', () => {
    expect(() => loadConfig({ ...slack })).toThrow(ConfigError);
  });

  it('applies defaults and parses lists', () => {
    const config = loadConfig({
      ...flagsmith,
      ...slack,
      FLAGBOT_APPROVERS: 'slack:U1, teams:29:abc ,',
    });
    expect(config.flagsmith.apiUrl).toBe('http://localhost:8000/api/v1');
    expect(config.core.approvers).toEqual(['slack:U1', 'teams:29:abc']);
    expect(config.core.productionEnvironments).toEqual(['production']);
    expect(config.core.approvalTtlMinutes).toBe(30);
    expect(config.storage.databasePath).toBe('./data/flagbot.sqlite');
  });

  it('rejects a user ID without its platform and shows how to write it', () => {
    expect(() =>
      loadConfig({ ...flagsmith, ...slack, FLAGBOT_OPERATORS: 'slack:U1, U0CM57UMDUN' }),
    ).toThrow(
      'FLAGBOT_OPERATORS: write U0CM57UMDUN as platform:userId, e.g. slack:U0CM57UMDUN. Run /flag whoami to see yours.',
    );
    expect(() => loadConfig({ ...flagsmith, ...slack, FLAGBOT_APPROVERS: 'discord:U1' })).toThrow(
      'FLAGBOT_APPROVERS',
    );
  });

  it('reads the database path from env', () => {
    const config = loadConfig({ ...flagsmith, ...slack, FLAGBOT_DATABASE_PATH: '/data/f.sqlite' });
    expect(config.storage.databasePath).toBe('/data/f.sqlite');
  });
});
