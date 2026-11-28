import type { ChatPort, Clock, FlagsPort, StorePort } from '../ports/index.js';
import type { ChatInput, CoreConfig, FlagChangedEvent, Platform, Reply } from './types/index.js';
import { approveReply } from './commands/approve.js';
import { helpReply } from './commands/help.js';
import { offReply } from './commands/off.js';
import { onReply } from './commands/on.js';
import { rejectReply } from './commands/reject.js';
import { searchReply } from './commands/search.js';
import { setupReply } from './commands/setup.js';
import { statusReply } from './commands/status.js';
import { subscribeReply } from './commands/subscribe.js';
import { unknownCommandReply } from './commands/unknown-command.js';
import { whoamiReply } from './commands/whoami.js';
import { notifyFlagChanged } from './notify-flag-changed.js';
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

export function createCore(deps: CoreDeps): Core {
  return {
    async handleChat(input) {
      if (input.kind === 'action') {
        // A click edits the request message in place; a typed approve or reject posts a new one.
        const { name, approvalId } = input.action;
        return name === 'approve'
          ? approveReply(deps, input.actor, approvalId, true)
          : rejectReply(deps, input.actor, approvalId, true);
      }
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
        case 'setup':
          return setupReply(deps);
        case 'off':
          return offReply(deps, input.actor, command);
        case 'on':
          return onReply(deps, input.actor, input.place, command);
        case 'approve':
          return approveReply(deps, input.actor, command.words[0] ?? '', false);
        case 'reject':
          return rejectReply(deps, input.actor, command.words[0] ?? '', false);
        case 'subscribe':
          return subscribeReply(deps, input.place, command);
        default:
          return unknownCommandReply(command.name);
      }
    },
    handleFlagChanged(event) {
      return notifyFlagChanged(deps, event);
    },
  };
}
