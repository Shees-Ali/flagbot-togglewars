import type { ChatPort, Clock, FlagsPort, StorePort } from '../ports/index.js';
import type { ChatInput, CoreConfig, FlagChangedEvent, Platform, Reply } from './types/index.js';
import { helpReply } from './commands/help.js';
import { unknownCommandReply } from './commands/unknown-command.js';

// Everything the core needs from outside; app.ts passes real adapters, tests pass fakes.
export type CoreDeps = {
  flags: FlagsPort;
  store: StorePort;
  // Only the platforms that are set up, used to push notifications.
  chats: Partial<Record<Platform, ChatPort>>;
  clock: Clock;
  config: CoreConfig;
};

// The two ways in: something happened in chat, or a flag changed in Flagsmith.
export type Core = {
  handleChat(input: ChatInput): Promise<Reply>;
  handleFlagChanged(event: FlagChangedEvent): Promise<void>;
};

// Skeleton: only `help` works so the chat adapters have something real to call on day one.
export function createCore(_deps: CoreDeps): Core {
  return {
    async handleChat(input) {
      if (input.kind === 'action') return unknownCommandReply(input.action.name);
      // The first word is the command name, e.g. status in 'status checkout'.
      const name = input.text.trim().split(/\s+/)[0]?.toLowerCase() ?? '';
      if (name === '' || name === 'help') return helpReply();
      return unknownCommandReply(name);
    },
    async handleFlagChanged() {
      // Notifications come with the subscribe command.
    },
  };
}
