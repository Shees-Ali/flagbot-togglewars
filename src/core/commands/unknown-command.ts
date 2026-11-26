import type { Reply } from '../types/index.js';

// Shown for anything the core doesn't recognise, pointing the person to help.
export function unknownCommandReply(name: string): Reply {
  return {
    visibility: 'private',
    replaceOriginal: false,
    message: {
      tone: 'danger',
      title: `Unknown command: ${name}`,
      text: 'Try `help` to see what Flagbot can do.',
      fields: [],
      buttons: [],
    },
  };
}
