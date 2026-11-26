import { describe, expect, it } from 'vitest';
import { createFlagsmithFlags } from './create-flagsmith-flags.js';
import type { FetchFn } from './flagsmith-http.js';

const BASE = 'http://flagsmith.test/api/v1';

type Handler = (body: unknown) => { status?: number; body: unknown };

// A fake Flagsmith: answers "METHOD /path?query" routes and records every request.
function fakeFlagsmith(routes: Record<string, Handler>) {
  const calls: { route: string; body: unknown }[] = [];
  const fetchFn: FetchFn = async (input, init) => {
    const route = `${init?.method ?? 'GET'} ${String(input).replace(BASE, '')}`;
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ route, body });
    const handler = routes[route];
    if (!handler) return new Response('{}', { status: 404 });
    const reply = handler(body);
    return new Response(JSON.stringify(reply.body), { status: reply.status ?? 200 });
  };
  return {
    fetchFn,
    calls,
    count: (route: string) => calls.filter((c) => c.route === route).length,
  };
}

const page = (results: unknown[]) => ({ body: { count: results.length, next: null, results } });

const ENVIRONMENTS = page([
  { id: 1, name: 'dev', api_key: 'dev-key', use_v2_feature_versioning: false },
  { id: 2, name: 'production', api_key: 'prod-key', use_v2_feature_versioning: false },
  { id: 3, name: 'legacy', api_key: 'v2-key', use_v2_feature_versioning: true },
]);

const defaultState = (id: number, enabled: boolean, value: unknown) => ({
  id,
  feature: 5,
  enabled,
  feature_state_value: value,
  identity: null,
  feature_segment: null,
});

function setup(now = () => 0) {
  let prodEnabled = false;
  const fake = fakeFlagsmith({
    'GET /environments/?project=1': () => ENVIRONMENTS,
    'GET /projects/1/features/?search=checkout&is_archived=false&page_size=100': () =>
      page([
        { id: 3, name: 'CHECKOUT', description: null },
        { id: 4, name: 'checkout', description: 'New checkout flow' },
        { id: 7, name: 'checkout_v2', description: null },
      ]),
    'GET /projects/1/features/?search=nothing&is_archived=false&page_size=100': () => page([]),
    'GET /projects/1/features/?search=payments&is_archived=false&page_size=100': () =>
      page([
        { id: 8, name: 'payments', description: null, is_archived: true },
        { id: 9, name: 'Payments', description: null },
      ]),
    'GET /projects/1/features/?search=check&is_archived=false&page_size=2': () =>
      page([
        { id: 4, name: 'checkout', description: null },
        { id: 7, name: 'checkout_v2', description: null },
      ]),
    'GET /environments/dev-key/featurestates/?feature=5': () =>
      page([
        { ...defaultState(51, true, 'blue'), identity: { id: 1 } },
        { ...defaultState(52, false, null), feature_segment: 3 },
        defaultState(50, true, 'green'),
      ]),
    'GET /environments/prod-key/featurestates/?feature=5': () =>
      page([defaultState(60, prodEnabled, 42)]),
    'GET /environments/v2-key/featurestates/?feature=5': () => page([defaultState(70, true, null)]),
    'PATCH /environments/prod-key/featurestates/60/': (body) => {
      prodEnabled = (body as { enabled: boolean }).enabled;
      return { body: { feature: 5, enabled: prodEnabled } };
    },
  });
  const flags = createFlagsmithFlags(
    { apiUrl: BASE, apiKey: 'key', projectId: 1 },
    { fetchFn: fake.fetchFn, now },
  );
  return { flags, fake };
}

describe('createFlagsmithFlags', () => {
  it('lists environments by name and key', async () => {
    const { flags } = setup();
    expect(await flags.listEnvironments()).toEqual([
      { name: 'dev', key: 'dev-key' },
      { name: 'production', key: 'prod-key' },
      { name: 'legacy', key: 'v2-key' },
    ]);
  });

  it('caches environments for a minute', async () => {
    let time = 0;
    const { flags, fake } = setup(() => time);
    await flags.listEnvironments();
    await flags.listEnvironments();
    expect(fake.count('GET /environments/?project=1')).toBe(1);
    time = 61_000;
    await flags.listEnvironments();
    expect(fake.count('GET /environments/?project=1')).toBe(2);
  });

  it('prefers an exact name match over a different case', async () => {
    const { flags } = setup();
    expect(await flags.findFlag('checkout')).toEqual({
      id: 4,
      name: 'checkout',
      description: 'New checkout flow',
    });
  });

  it('falls back to a case-insensitive match and skips archived flags', async () => {
    const { flags } = setup();
    expect((await flags.findFlag('payments'))?.id).toBe(9);
  });

  it('returns null when no flag has that name', async () => {
    const { flags } = setup();
    expect(await flags.findFlag('nothing')).toBeNull();
  });

  it('searches with the requested limit', async () => {
    const { flags } = setup();
    const results = await flags.searchFlags('check', 2);
    expect(results.map((flag) => flag.name)).toEqual(['checkout', 'checkout_v2']);
  });

  it('reads only the environment default, ignoring overrides', async () => {
    const { flags } = setup();
    expect(await flags.getState(5, 'dev-key')).toEqual({
      featureStateId: 50,
      environmentKey: 'dev-key',
      enabled: true,
      value: 'green',
    });
  });

  it('reads one state per environment', async () => {
    const { flags } = setup();
    const states = await flags.getStates(5);
    expect(states.map((s) => [s.environmentKey, s.enabled, s.value])).toEqual([
      ['dev-key', true, 'green'],
      ['prod-key', false, '42'],
      ['v2-key', true, null],
    ]);
  });

  it('turns a flag on and returns the state read back from Flagsmith', async () => {
    const { flags, fake } = setup();
    const state = await flags.setEnabled('prod-key', 60, true);
    expect(fake.calls.find((c) => c.route.startsWith('PATCH'))?.body).toEqual({ enabled: true });
    expect(state).toEqual({
      featureStateId: 60,
      environmentKey: 'prod-key',
      enabled: true,
      value: '42',
    });
  });

  it('refuses to change an environment that uses versioning v2', async () => {
    const { flags, fake } = setup();
    await expect(flags.setEnabled('v2-key', 70, false)).rejects.toThrow(/versioning v2/);
    expect(fake.calls.some((c) => c.route.startsWith('PATCH'))).toBe(false);
  });

  it('refreshes environments once before calling a key unknown', async () => {
    const { flags, fake } = setup();
    await expect(flags.setEnabled('missing-key', 1, true)).rejects.toThrow(
      'That environment is not in the Flagsmith project',
    );
    expect(fake.count('GET /environments/?project=1')).toBe(2);
  });
});
