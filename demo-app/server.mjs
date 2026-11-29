import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { readFlag } from './read-flag.mjs';

const settings = {
  apiUrl: (process.env.FLAGSMITH_API_URL ?? 'http://localhost:8000/api/v1').replace(/\/+$/, ''),
  environmentKey: process.env.DEMO_ENVIRONMENT_KEY ?? '',
  flagName: process.env.DEMO_FLAG ?? 'new_checkout',
};
const port = Number(process.env.DEMO_PORT ?? 3000);
const page = await readFile(new URL('./index.html', import.meta.url));

// The browser asks this server, not Flagsmith, so the page works without CORS or a key in the browser.
async function flagState() {
  if (!settings.environmentKey) {
    return { error: 'Set DEMO_ENVIRONMENT_KEY in .env (Flagsmith: Environment settings > Keys).' };
  }
  try {
    return { flag: settings.flagName, enabled: await readFlag(settings) };
  } catch (error) {
    return { flag: settings.flagName, error: error.message };
  }
}

createServer(async (request, response) => {
  if (request.url === '/flag') {
    response.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    response.end(JSON.stringify(await flagState()));
    return;
  }
  response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  response.end(page);
}).listen(port, () => console.log(`Demo shop on http://localhost:${port}`));
