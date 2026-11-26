import { FlagsmithError } from './flagsmith-error.js';
import type { Paginated } from './flagsmith-responses.js';

export type FetchFn = typeof fetch;

type Query = Record<string, string | number | boolean>;

// Talks HTTP to the Admin API so the rest of the adapter only deals with paths and JSON.
export type FlagsmithHttp = {
  get<T>(path: string, query?: Query): Promise<T>;
  patch<T>(path: string, body: unknown): Promise<T>;
  getAllPages<T>(path: string, query?: Query): Promise<T[]>;
};

const TIMEOUT_MS = 10_000;

// Stops a broken `next` link from looping forever.
const MAX_PAGES = 50;

export function createFlagsmithHttp(
  config: { apiUrl: string; apiKey: string },
  fetchFn: FetchFn = fetch,
): FlagsmithHttp {
  function buildUrl(path: string, query: Query = {}): string {
    const params = new URLSearchParams(
      Object.entries(query).map(([k, v]): [string, string] => [k, String(v)]),
    );
    const search = params.toString();
    return `${config.apiUrl}${path}${search ? `?${search}` : ''}`;
  }

  async function request<T>(method: string, path: string, url: string, body?: unknown): Promise<T> {
    let response: Response;
    try {
      response = await fetchFn(url, {
        method,
        headers: {
          Authorization: `Api-Key ${config.apiKey}`,
          Accept: 'application/json',
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new FlagsmithError(`Can't reach Flagsmith at ${config.apiUrl}`);
    }
    if (response.status === 401 || response.status === 403) {
      throw new FlagsmithError('Flagsmith rejected the API key', response.status);
    }
    if (!response.ok) {
      throw new FlagsmithError(
        `Flagsmith returned ${response.status} for ${method} ${path}`,
        response.status,
      );
    }
    return (await response.json()) as T;
  }

  return {
    get: (path, query) => request('GET', path, buildUrl(path, query)),
    patch: (path, body) => request('PATCH', path, buildUrl(path), body),
    async getAllPages<T>(path: string, query?: Query): Promise<T[]> {
      const items: T[] = [];
      let url: string | null = buildUrl(path, query);
      for (let page = 0; url && page < MAX_PAGES; page++) {
        const body: Paginated<T> | T[] = await request('GET', path, url);
        if (Array.isArray(body)) return body;
        items.push(...body.results);
        // Reuse only the query from `next`, so the key is never sent to a host Flagsmith names.
        url = body.next ? `${config.apiUrl}${path}${new URL(body.next).search}` : null;
      }
      return items;
    },
  };
}
