import type { FlagsmithConfig } from '../../config/load-config.js';
import type { Flag, FlagState } from '../../core/types/index.js';
import type { FlagsPort } from '../../ports/index.js';
import { FlagsmithError } from './flagsmith-error.js';
import { createFlagsmithHttp, type FetchFn } from './flagsmith-http.js';
import type {
  Paginated,
  RawEnvironment,
  RawFeature,
  RawFeatureState,
} from './flagsmith-responses.js';
import { isEnvironmentDefault, toFlag, toFlagState } from './to-domain.js';

// Environments rarely change, so a short cache saves a call on every status command.
const ENVIRONMENT_CACHE_MS = 60_000;

const MAX_SEARCH_RESULTS = 100;

export type FlagsmithFlagsOptions = { fetchFn?: FetchFn; now?: () => number };

// FlagsPort backed by Flagsmith's Admin API, using the stable featurestates routes.
export function createFlagsmithFlags(
  config: Pick<FlagsmithConfig, 'apiUrl' | 'apiKey' | 'projectId'>,
  options: FlagsmithFlagsOptions = {},
): FlagsPort {
  const http = createFlagsmithHttp(config, options.fetchFn);
  const now = options.now ?? Date.now;
  let cachedEnvironments: { at: number; list: RawEnvironment[] } | null = null;

  async function environments(forceRefresh = false): Promise<RawEnvironment[]> {
    const fresh = cachedEnvironments && now() - cachedEnvironments.at < ENVIRONMENT_CACHE_MS;
    if (cachedEnvironments && fresh && !forceRefresh) return cachedEnvironments.list;
    const list = await http.getAllPages<RawEnvironment>('/environments/', {
      project: config.projectId,
    });
    cachedEnvironments = { at: now(), list };
    return list;
  }

  // Looks up an environment by key, refreshing once in case it was created after we cached.
  async function environmentByKey(key: string): Promise<RawEnvironment> {
    const found =
      (await environments()).find((env) => env.api_key === key) ??
      (await environments(true)).find((env) => env.api_key === key);
    if (!found) throw new FlagsmithError('That environment is not in the Flagsmith project');
    return found;
  }

  async function searchFeatures(text: string, pageSize: number): Promise<RawFeature[]> {
    const page = await http.get<Paginated<RawFeature>>(`/projects/${config.projectId}/features/`, {
      search: text,
      is_archived: false,
      page_size: pageSize,
    });
    return page.results.filter((feature) => !feature.is_archived);
  }

  async function getState(flagId: number, environmentKey: string): Promise<FlagState | null> {
    const states = await http.getAllPages<RawFeatureState>(
      `/environments/${encodeURIComponent(environmentKey)}/featurestates/`,
      { feature: flagId },
    );
    const state = states.find((raw) => raw.feature === flagId && isEnvironmentDefault(raw));
    return state ? toFlagState(state, environmentKey) : null;
  }

  return {
    async listEnvironments() {
      return (await environments()).map((env) => ({ name: env.name, key: env.api_key }));
    },

    async findFlag(name): Promise<Flag | null> {
      const features = await searchFeatures(name, MAX_SEARCH_RESULTS);
      const match =
        features.find((feature) => feature.name === name) ??
        features.find((feature) => feature.name.toLowerCase() === name.toLowerCase());
      return match ? toFlag(match) : null;
    },

    async searchFlags(text, limit) {
      const size = Math.min(Math.max(limit, 1), MAX_SEARCH_RESULTS);
      return (await searchFeatures(text, size)).slice(0, size).map(toFlag);
    },

    async getStates(flagId) {
      const list = await environments();
      const states = await Promise.all(list.map((env) => getState(flagId, env.api_key)));
      return states.filter((state): state is FlagState => state !== null);
    },

    getState,

    async setEnabled(environmentKey, featureStateId, enabled) {
      const env = await environmentByKey(environmentKey);
      if (env.use_v2_feature_versioning) {
        throw new FlagsmithError(
          `Environment "${env.name}" uses Flagsmith feature versioning v2, which Flagbot can't change yet. Use the Flagsmith dashboard.`,
        );
      }
      const key = encodeURIComponent(environmentKey);
      const updated = await http.patch<{ feature: number }>(
        `/environments/${key}/featurestates/${featureStateId}/`,
        { enabled },
      );
      // The PATCH reply has no value, so read the state back to return the full picture.
      const state = await getState(updated.feature, environmentKey);
      if (!state)
        throw new FlagsmithError('Flagsmith accepted the change but the state is missing');
      return state;
    },
  };
}
