import type { NeutralMessage } from './message.js';

// Chat apps Flagbot can run in.
export type Platform = 'slack' | 'teams';

// The person who typed a command or clicked a button.
export type Actor = { platform: Platform; userId: string; displayName: string };

// Where a message lives: a channel or chat, plus a thread if it is a reply.
export type Place = { platform: Platform; conversationId: string; threadId?: string };

// What a button click means, e.g. approve request 42.
export type ChatAction = { name: 'approve' | 'reject'; approvalId: string };

// The adapter strips the /flag prefix or the @mention before building this.
export type ChatInput =
  | { kind: 'text'; actor: Actor; place: Place; text: string }
  | { kind: 'action'; actor: Actor; place: Place; action: ChatAction };

// The core's answer to one chat input; the adapter decides how to draw it.
export type Reply = {
  // private: only the person who asked sees it (where the platform allows).
  visibility: 'private' | 'channel';
  // True when answering a button click, so the clicked message gets edited in place.
  replaceOriginal: boolean;
  message: NeutralMessage;
};
