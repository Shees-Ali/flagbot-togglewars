import { describe, expect, it } from 'vitest';
import { createEnvironmentKeys } from './environment-keys.js';
import type { FlagsmithHttp } from './flagsmith-http.js';

// An HTTP fake that serves the given environments and counts the calls.
function fakeHttp(lists: { id: number; name: string; api_key: string }[][]) {
  let calls = 0;
  const http = {
    getAllPages: async () => lists[Math.min(calls++, lists.length - 1)],
  } as unknown as FlagsmithHttp;
  return { http, calls: () => calls };
}

const PROD = { id: 2, name: 'Production', api_key: 'prod-key' };
const DEV = { id: 1, name: 'Development', api_key: 'dev-key' };

describe('createEnvironmentKeys', () => {
  it('finds the key for an environment ID and remembers it', async () => {
    const { http, calls } = fakeHttp([[PROD, DEV]]);
    const keys = createEnvironmentKeys(http, 1);
    expect(await keys.keyFor(2)).toBe('prod-key');
    expect(await keys.keyFor(1)).toBe('dev-key');
    expect(calls()).toBe(1);
  });

  it('refreshes for an environment created after the last lookup', async () => {
    const { http } = fakeHttp([[DEV], [DEV, PROD]]);
    const keys = createEnvironmentKeys(http, 1);
    expect(await keys.keyFor(1)).toBe('dev-key');
    expect(await keys.keyFor(2)).toBe('prod-key');
  });

  it('returns null for an environment that is not in the project', async () => {
    const { http } = fakeHttp([[DEV]]);
    expect(await createEnvironmentKeys(http, 1).keyFor(99)).toBeNull();
  });
});
