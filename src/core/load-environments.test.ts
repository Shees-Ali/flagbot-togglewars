import { describe, expect, it } from 'vitest';
import type { FlagsPort } from '../ports/index.js';
import { loadEnvironments } from './load-environments.js';

describe('loadEnvironments', () => {
  it('marks production by name, ignoring case', async () => {
    const flags = {
      listEnvironments: async () => [
        { name: 'Development', key: 'dev' },
        { name: 'Production', key: 'prod' },
      ],
    } as Pick<FlagsPort, 'listEnvironments'> as FlagsPort;
    expect(await loadEnvironments(flags, ['production'])).toEqual([
      { name: 'Development', key: 'dev', isProduction: false },
      { name: 'Production', key: 'prod', isProduction: true },
    ]);
  });
});
