import type { Reply } from '../types/index.js';

// Lookups return what they found or an error reply to send back; this tells the two apart.
export function isReply<T extends object>(value: T | Reply): value is Reply {
  return 'visibility' in value && 'message' in value;
}
