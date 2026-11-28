import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { FlagChangedEvent } from '../../core/types/index.js';
import type { EventsPort } from '../../ports/index.js';
import type { EnvironmentKeys } from './environment-keys.js';
import { logFailure } from './log-failure.js';
import { readWebhook } from './read-webhook.js';
import { verifySignature } from './verify-signature.js';

export const WEBHOOK_PATH = '/webhooks/flagsmith';

// Flagsmith payloads are a few kilobytes; anything far bigger is not from Flagsmith.
const MAX_BODY_BYTES = 1_000_000;

type Handler = (event: FlagChangedEvent) => Promise<void>;

export type WebhookReceiver = EventsPort & {
  start(): Promise<void>;
  stop(): Promise<void>;
  // The local address to give Flagsmith, known once started (the port can be 0 in tests).
  readonly url: string;
};

export type WebhookReceiverOptions = {
  port: number;
  secret: string;
  environmentKeys: EnvironmentKeys;
  now?: () => Date;
};

// Receives Flagsmith environment webhooks, checks the signature, and passes flag changes to the core.
export function createWebhookReceiver(options: WebhookReceiverOptions): WebhookReceiver {
  const now = options.now ?? (() => new Date());
  let handler: Handler | null = null;
  const server = createServer((request, response) => {
    receive(request, response).catch((error: unknown) => logFailure('request', error));
  });

  async function receive(request: IncomingMessage, response: ServerResponse): Promise<void> {
    if (request.method !== 'POST' || request.url?.split('?')[0] !== WEBHOOK_PATH) {
      return answer(response, 404, 'Not found');
    }
    const body = await readBody(request);
    if (!body) return answer(response, 413, 'Too large');
    const signature = request.headers['x-flagsmith-signature'];
    if (!verifySignature(body, firstValue(signature), options.secret)) {
      console.warn(
        'Flagsmith webhook refused: bad signature. Check FLAGSMITH_WEBHOOK_SECRET matches the webhook secret in Flagsmith.',
      );
      return answer(response, 401, 'Bad signature');
    }
    let payload: unknown;
    try {
      payload = JSON.parse(body.toString('utf8'));
    } catch {
      return answer(response, 400, 'Not JSON');
    }
    // Answer first: Flagsmith doesn't retry, so a slow chat post must not make the request time out.
    answer(response, 200, 'OK');
    await deliver(payload);
  }

  async function deliver(payload: unknown): Promise<void> {
    const change = readWebhook(payload, now());
    if (!change || !handler) return;
    const environmentKey = await options.environmentKeys.keyFor(change.environmentId);
    if (!environmentKey) {
      console.warn(
        `Flagsmith webhook ignored: environment ${change.environmentId} is not in FLAGSMITH_PROJECT_ID.`,
      );
      return;
    }
    const { flagName, before, after, changedBy, at } = change;
    try {
      await handler({ environmentKey, flagName, before, after, changedBy, at });
    } catch (error) {
      logFailure('notification', error);
    }
  }

  return {
    onFlagChanged(next) {
      handler = next;
    },
    get url() {
      const address = server.address() as AddressInfo | null;
      return `http://localhost:${address?.port ?? options.port}${WEBHOOK_PATH}`;
    },
    start() {
      return new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(options.port, () => {
          server.off('error', reject);
          resolve();
        });
      });
    },
    stop() {
      return new Promise((resolve) => server.close(() => resolve()));
    },
  };
}

// Reads the raw bytes, because the signature is over the body exactly as sent; null when too big.
async function readBody(request: IncomingMessage): Promise<Buffer | null> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    size += (chunk as Buffer).length;
    if (size > MAX_BODY_BYTES) return null;
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks);
}

function firstValue(header: string | string[] | undefined): string | undefined {
  return Array.isArray(header) ? header[0] : header;
}

function answer(response: ServerResponse, status: number, text: string): void {
  response.writeHead(status, { 'Content-Type': 'text/plain' }).end(text);
}
