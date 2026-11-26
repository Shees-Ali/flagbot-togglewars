import type { FlagsPort } from '../ports/index.js';
import type { Environment } from './types/index.js';

// Flagsmith knows the environments; only our config knows which ones count as production.
export async function loadEnvironments(
  flags: FlagsPort,
  productionNames: string[],
): Promise<Environment[]> {
  const production = new Set(productionNames.map((name) => name.toLowerCase()));
  const environments = await flags.listEnvironments();
  return environments.map((env) => ({
    ...env,
    isProduction: production.has(env.name.toLowerCase()),
  }));
}
