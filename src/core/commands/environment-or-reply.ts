import { findEnvironment } from '../find-environment.js';
import type { Environment, Reply } from '../types/index.js';
import { userErrorReply } from './user-error.js';

// Lists the real names on a miss, so a typo is fixed in one try.
export function environmentOrReply(environments: Environment[], name: string): Environment | Reply {
  const environment = findEnvironment(environments, name);
  if (environment) return environment;
  const names = environments.map((env) => env.name).join(', ');
  return userErrorReply(`No environment named ${name}`, `Flagsmith has: ${names}.`);
}
