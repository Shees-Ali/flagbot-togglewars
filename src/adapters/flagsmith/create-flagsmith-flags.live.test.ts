import 'dotenv/config';
import { beforeAll, describe, expect, it } from 'vitest';
import { createFlagsmithFlags } from './create-flagsmith-flags.js';

// Runs only on request against a real Flagsmith from our own .env; read-only, so it never changes flags.
const enabled =
  process.env.FLAGSMITH_LIVE_TEST === '1' || process.env.npm_lifecycle_event === 'test:live';

describe.skipIf(!enabled)('Flagsmith adapter against a live Flagsmith', () => {
  const missing = ['FLAGSMITH_API_URL', 'FLAGSMITH_API_KEY', 'FLAGSMITH_PROJECT_ID'].filter(
    (key) => !process.env[key],
  );
  beforeAll(() => {
    if (missing.length > 0) throw new Error(`Live test needs these in .env: ${missing.join(', ')}`);
  });

  const flags = createFlagsmithFlags({
    apiUrl: (process.env.FLAGSMITH_API_URL ?? '').replace(/\/+$/, ''),
    apiKey: process.env.FLAGSMITH_API_KEY ?? '',
    projectId: Number(process.env.FLAGSMITH_PROJECT_ID),
  });

  it('lists environments', async () => {
    const environments = await flags.listEnvironments();
    expect(environments.length).toBeGreaterThan(0);
  });

  it('finds a flag and reads its state in every environment', async () => {
    const [first] = await flags.searchFlags('', 1);
    if (!first) return; // An empty project has nothing more to check.
    expect(await flags.findFlag(first.name)).toEqual(first);
    const states = await flags.getStates(first.id);
    expect(states.length).toBe((await flags.listEnvironments()).length);
  });
});
