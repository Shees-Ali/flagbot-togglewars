import type { FlagsPort } from '../../ports/index.js';
import type { Reply } from '../types/index.js';
import { userErrorReply } from './user-error.js';

// Kept short so the reply fits in one chat message (see docs/03-design.md).
export const SEARCH_LIMIT = 10;

// Finds flags whose name contains the text, so people can get a name for status, on or off.
export async function searchReply(flags: FlagsPort, text: string): Promise<Reply> {
  if (!text) return userErrorReply('Usage: `search <text>`', 'For example: `search checkout`.');
  const results = await flags.searchFlags(text, SEARCH_LIMIT);
  const full = results.length === SEARCH_LIMIT;
  return {
    visibility: 'private',
    replaceOriginal: false,
    message: {
      tone: 'info',
      title: results.length > 0 ? `Flags matching "${text}"` : `No flags match "${text}"`,
      ...(full ? { text: `Showing the first ${SEARCH_LIMIT}. Try a longer search.` } : {}),
      fields: results.map((flag) => ({ label: flag.name, value: flag.description })),
      buttons: [],
    },
  };
}
