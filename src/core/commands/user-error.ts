import type { Reply } from '../types/index.js';

// Every user mistake looks the same: private, so a typo doesn't show up in the channel.
export function userErrorReply(title: string, text?: string): Reply {
  return {
    visibility: 'private',
    replaceOriginal: false,
    message: { tone: 'danger', title, ...(text ? { text } : {}), fields: [], buttons: [] },
  };
}
