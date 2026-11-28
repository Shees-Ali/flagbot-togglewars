import type { FlagsmithHttp } from './flagsmith-http.js';
import type { RawEnvironment } from './flagsmith-responses.js';

// Webhooks name the environment by numeric ID; the core knows it by API key.
export type EnvironmentKeys = { keyFor(environmentId: number): Promise<string | null> };

export function createEnvironmentKeys(http: FlagsmithHttp, projectId: number): EnvironmentKeys {
  let known = new Map<number, string>();

  async function refresh(): Promise<void> {
    const list = await http.getAllPages<RawEnvironment>('/environments/', { project: projectId });
    known = new Map(list.map((env) => [env.id, env.api_key]));
  }

  return {
    // Refreshes once on a miss, in case the environment was created after the last lookup.
    async keyFor(environmentId) {
      if (!known.has(environmentId)) await refresh();
      return known.get(environmentId) ?? null;
    },
  };
}
