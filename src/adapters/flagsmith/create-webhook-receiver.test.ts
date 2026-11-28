import { createHmac } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FlagChangedEvent } from '../../core/types/index.js';
import { createWebhookReceiver, type WebhookReceiver } from './create-webhook-receiver.js';
import { flagUpdated } from './test-fakes.js';

const SECRET = 's3cret';
const keys = { keyFor: async (id: number) => (id === 2 ? 'prod-key' : null) };

let receiver: WebhookReceiver | null = null;

// A receiver on a free port whose handler resolves the returned promise with the first event.
async function startReceiver() {
  receiver = createWebhookReceiver({ port: 0, secret: SECRET, environmentKeys: keys });
  const events: FlagChangedEvent[] = [];
  const delivered = new Promise<void>((resolve) => {
    receiver?.onFlagChanged(async (event) => {
      events.push(event);
      resolve();
    });
  });
  await receiver.start();
  return { url: receiver.url, events, delivered };
}

// Posts a body signed the way Flagsmith signs it, unless a signature is given.
function post(url: string, payload: unknown, signature?: string) {
  const body = JSON.stringify(payload);
  const signed = createHmac('sha256', SECRET).update(body).digest('hex');
  return fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Flagsmith-Signature': signature ?? signed },
    body,
  });
}

afterEach(async () => {
  await receiver?.stop();
  receiver = null;
  vi.restoreAllMocks();
});

describe('createWebhookReceiver', () => {
  it('passes a signed flag change to the core with the environment key', async () => {
    const { url, events, delivered } = await startReceiver();
    const response = await post(url, flagUpdated());
    expect(response.status).toBe(200);
    await delivered;
    expect(events).toEqual([
      {
        environmentKey: 'prod-key',
        flagName: 'new_checkout',
        before: { enabled: true, value: null },
        after: { enabled: false, value: null },
        changedBy: 'ada@example.com',
        at: new Date('2026-11-29T03:10:00.123Z'),
      },
    ]);
  });

  it('refuses a request with a bad signature and says which key to check', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { url, events } = await startReceiver();
    const response = await post(url, flagUpdated(), 'ab'.repeat(32));
    expect(response.status).toBe(401);
    expect(events).toEqual([]);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('FLAGSMITH_WEBHOOK_SECRET'));
  });

  it('answers 404 for other paths and methods, and 400 for a signed body that is not JSON', async () => {
    const { url } = await startReceiver();
    expect(
      (await fetch(url.replace('/webhooks/flagsmith', '/other'), { method: 'POST' })).status,
    ).toBe(404);
    expect((await fetch(url)).status).toBe(404);
    const notJson = 'not json';
    const signature = createHmac('sha256', SECRET).update(notJson).digest('hex');
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'X-Flagsmith-Signature': signature },
      body: notJson,
    });
    expect(response.status).toBe(400);
  });

  it('accepts but ignores events that are not flag changes, and unknown environments', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { url, events } = await startReceiver();
    expect((await post(url, { event_type: 'AUDIT_LOG_CREATED', data: {} })).status).toBe(200);
    const elsewhere = flagUpdated(
      { environment: { id: 9, name: 'Other' } },
      {
        enabled: false,
        environment: { id: 9, name: 'Other' },
      },
    );
    expect((await post(url, elsewhere)).status).toBe(200);
    await vi.waitFor(() => expect(warn).toHaveBeenCalled());
    expect(events).toEqual([]);
  });

  it('logs a failed notification instead of crashing', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    receiver = createWebhookReceiver({ port: 0, secret: SECRET, environmentKeys: keys });
    receiver.onFlagChanged(async () => {
      throw new Error('Slack is down');
    });
    await receiver.start();
    expect((await post(receiver.url, flagUpdated())).status).toBe(200);
    await vi.waitFor(() =>
      expect(log).toHaveBeenCalledWith(expect.stringContaining('Slack is down')),
    );
  });
});
