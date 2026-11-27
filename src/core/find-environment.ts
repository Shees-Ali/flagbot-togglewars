import type { Environment } from './types/index.js';

// People type names in any case (prod, Prod), while Flagsmith keeps them as they were created.
export function findEnvironment(environments: Environment[], name: string): Environment | null {
  const wanted = name.toLowerCase();
  return environments.find((env) => env.name.toLowerCase() === wanted) ?? null;
}
