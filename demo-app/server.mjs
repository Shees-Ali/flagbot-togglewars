import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { checkoutResult } from './checkout.mjs';
import { createFlagSource } from './flag-source.mjs';

const settings = {
  apiUrl: (process.env.FLAGSMITH_API_URL ?? 'http://localhost:8000/api/v1').replace(/\/+$/, ''),
  environmentKey: process.env.DEMO_ENVIRONMENT_KEY ?? '',
};
const port = Number(process.env.DEMO_PORT ?? 3000);

// Only these files are served, so nothing else in the folder can be fetched by path.
const FILES = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/shop.css': ['shop.css', 'text/css; charset=utf-8'],
  '/shop.js': ['shop.js', 'text/javascript; charset=utf-8'],
  '/catalog.mjs': ['catalog.mjs', 'text/javascript; charset=utf-8'],
  '/pricing.mjs': ['pricing.mjs', 'text/javascript; charset=utf-8'],
  '/shop-flags.mjs': ['shop-flags.mjs', 'text/javascript; charset=utf-8'],
};
const files = await loadFiles();
const flagSource = createFlagSource(settings);
let nextOrderNumber = 1041;

// The browser asks this server, not Flagsmith, so the page works without CORS or a key in the browser.
createServer(async (request, response) => {
  const path = (request.url ?? '/').split('?')[0];
  try {
    if (request.method === 'GET' && path === '/state') {
      return sendJson(response, 200, await flagSource.current());
    }
    if (request.method === 'POST' && path === '/checkout') return await checkout(response);
    const file = files[path];
    if (request.method === 'GET' && file) {
      response.writeHead(200, { 'Content-Type': file.type, 'Cache-Control': 'no-store' });
      return response.end(file.body);
    }
    sendJson(response, 404, { error: 'Not found' });
  } catch (error) {
    sendJson(response, 500, { error: error.message });
  }
}).listen(port, () => console.log(`Demo shop on http://localhost:${port}`));

// Every order reads the flags, so turning new_checkout off from chat fixes the very next payment.
async function checkout(response) {
  const state = await flagSource.current();
  if (state.error) return sendJson(response, 502, { ok: false, error: state.error });
  const result = checkoutResult(state.flags, nextOrderNumber);
  if (result.body.ok) nextOrderNumber += 1;
  sendJson(response, result.status, result.body);
}

async function loadFiles() {
  const entries = await Promise.all(
    Object.entries(FILES).map(async ([path, [name, type]]) => {
      const body = await readFile(new URL(`./public/${name}`, import.meta.url));
      return [path, { body, type }];
    }),
  );
  return Object.fromEntries(entries);
}

function sendJson(response, status, body) {
  response.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  response.end(JSON.stringify(body));
}
