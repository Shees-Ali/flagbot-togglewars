import { toShopFlags } from './public/shop-flags.mjs';
import { readFlags } from './read-flags.mjs';

// The page polls and the order stream posts every few seconds; one Flagsmith call per second is plenty.
const MAX_AGE_MS = 1000;

// The shop's flags as Flagsmith has them now, shared by every request for up to a second.
export function createFlagSource(settings, read = readFlags, now = Date.now) {
  let cached = null;
  let pending = null;

  async function load() {
    if (!settings.environmentKey) {
      return {
        error: 'Set DEMO_ENVIRONMENT_KEY in .env (Flagsmith: Environment settings > Keys).',
      };
    }
    try {
      return { flags: toShopFlags(await read(settings)), checkedAt: new Date(now()).toISOString() };
    } catch (error) {
      return { error: error.message };
    }
  }

  return {
    async current() {
      if (cached && now() - cached.at < MAX_AGE_MS) return cached.state;
      // Callers that arrive while a read is under way wait for it instead of starting another.
      pending ??= load().then((state) => {
        cached = { at: now(), state };
        pending = null;
        return state;
      });
      return pending;
    },
  };
}
