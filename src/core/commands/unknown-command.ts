import type { Reply } from '../types/index.js';
import { userErrorReply } from './user-error.js';

// Shown for anything the core doesn't recognise, pointing the person to help.
export function unknownCommandReply(name: string): Reply {
  return userErrorReply(`Unknown command: ${name}`, 'Try `help` to see what Flagbot can do.');
}
