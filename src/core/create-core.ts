import type { ChatPort, Clock, FlagsPort, StorePort } from '../ports/index.js';
import type { ChatInput, CoreConfig, FlagChangedEvent, Platform, Reply } from './types/index.js';
import { helpReply } from './commands/help.js';
import { offReply } from './commands/off.js';
import { onReply } from './commands/on.js';
import { searchReply } from './commands/search.js';
import { statusReply } from './commands/status.js';
import { unknownCommandReply } from './commands/unknown-command.js';
import { whoamiReply } from './commands/whoami.js';
import { parseCommand } from './parse-command.js';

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

// Works so far: help, status, search, whoami, off, and on (production asks for approval).
export function createCore(deps: CoreDeps): Core {
  return {
    async handleChat(input) {
      if (input.kind === 'action') return unknownCommandReply(input.action.name);
      const command = parseCommand(input.text);
      switch (command.name) {
        case '':
        case 'help':
          return helpReply();
        case 'status':
          return statusReply(deps.flags, deps.config, command.words[0] ?? '');
        case 'search':
          return searchReply(deps.flags, command.rest);
        case 'whoami':
          return whoamiReply(deps.config, input.actor);
        case 'off':
          return offReply(deps, input.actor, command);
        case 'on':
          return onReply(deps, input.actor, input.place, command);
        default:
          return unknownCommandReply(command.name);
      }
    },
    async handleFlagChanged() {
      // Notifications come with the subscribe command.
    },
  };
}
