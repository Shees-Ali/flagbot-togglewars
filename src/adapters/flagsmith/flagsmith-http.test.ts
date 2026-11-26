import { describe, expect, it } from 'vitest';
import { FlagsmithError } from './flagsmith-error.js';
import { createFlagsmithHttp, type FetchFn } from './flagsmith-http.js';

const BASE = 'http://flagsmith.test/api/v1';
const KEY = 'secret-org-key';

type Call = { url: string; init: RequestInit };

// A fetch that answers from a list of canned responses, in order, and records each call.
function fakeFetch(responses: (Response | Error)[]) {
  const calls: Call[] = [];
  const fn: FetchFn = async (input, init) => {
    calls.push({ url: String(input), init: init ?? {} });
    const next = responses.shift();
    if (!next) throw new Error('No more fake responses');
    if (next instanceof Error) throw next;
    return next;
  };
  return { fn, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status });
}

function client(responses: (Response | Error)[]) {
  const fake = fakeFetch(responses);
  return { http: createFlagsmithHttp({ apiUrl: BASE, apiKey: KEY }, fake.fn), calls: fake.calls };
}

describe('createFlagsmithHttp', () => {
  it('sends the Api-Key header and the query', async () => {
    const { http, calls } = client([json({ ok: true })]);
    await http.get('/projects/', { search: 'check out', page_size: 5 });
    expect(calls[0]?.url).toBe(`${BASE}/projects/?search=check+out&page_size=5`);
    expect(new Headers(calls[0]?.init.headers).get('Authorization')).toBe(`Api-Key ${KEY}`);
  });

  it('sends PATCH bodies as JSON', async () => {
    const { http, calls } = client([json({ feature: 5 })]);
    await http.patch('/environments/k/featurestates/1/', { enabled: true });
    expect(calls[0]?.init.method).toBe('PATCH');
    expect(calls[0]?.init.body).toBe('{"enabled":true}');
  });

  it('follows every page but only ever calls our own base URL', async () => {
    const { http, calls } = client([
      json({
        count: 3,
        next: 'http://internal:9999/api/v1/environments/?page=2&project=1',
        results: [1, 2],
      }),
      json({ count: 3, next: null, results: [3] }),
    ]);
    const items = await http.getAllPages<number>('/environments/', { project: 1 });
    expect(items).toEqual([1, 2, 3]);
    expect(calls[1]?.url).toBe(`${BASE}/environments/?page=2&project=1`);
  });

  it('accepts list endpoints that are not paged', async () => {
    const { http } = client([json([1, 2])]);
    expect(await http.getAllPages<number>('/projects/')).toEqual([1, 2]);
  });

  it('reports a rejected key without showing it', async () => {
    const { http } = client([json({ detail: 'nope' }, 401)]);
    const error = await http.get('/projects/').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(FlagsmithError);
    expect((error as FlagsmithError).message).toBe('Flagsmith rejected the API key');
    expect((error as FlagsmithError).message).not.toContain(KEY);
  });

  it('names the route on other HTTP errors', async () => {
    const { http } = client([json({}, 500)]);
    await expect(http.get('/projects/')).rejects.toThrow(
      'Flagsmith returned 500 for GET /projects/',
    );
  });

  it('says Flagsmith is unreachable when the network fails', async () => {
    const { http } = client([new TypeError('fetch failed')]);
    await expect(http.get('/projects/')).rejects.toThrow(`Can't reach Flagsmith at ${BASE}`);
  });
});
