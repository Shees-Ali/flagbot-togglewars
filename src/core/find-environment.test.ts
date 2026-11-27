import { describe, expect, it } from 'vitest';
import { findEnvironment } from './find-environment.js';
import type { Environment } from './types/index.js';

const ENVIRONMENTS: Environment[] = [
  { name: 'Development', key: 'dev-key', isProduction: false },
  { name: 'Production', key: 'prod-key', isProduction: true },
];

describe('findEnvironment', () => {
  it('finds an environment whatever the case', () => {
    expect(findEnvironment(ENVIRONMENTS, 'production')?.key).toBe('prod-key');
    expect(findEnvironment(ENVIRONMENTS, 'PRODUCTION')?.key).toBe('prod-key');
  });

  it('returns null for a name Flagsmith does not have', () => {
    expect(findEnvironment(ENVIRONMENTS, 'staging')).toBeNull();
  });
});
