import type { Reply } from '../types/index.js';

// Keep in sync with the commands table in docs/03-design.md.
const COMMANDS: [usage: string, description: string][] = [
  ['status <flag>', 'Show the flag in every environment'],
  ['search <text>', 'Find up to 10 matching flags'],
  ['on <flag> <env>', 'Turn a flag on (production needs a second person to approve)'],
  ['off <flag> <env> <reason>', 'Turn a flag off right away, with a reason'],
  ['approve <id>', 'Approve a production request (same as its button)'],
  ['reject <id>', 'Reject a production request (same as its button)'],
  ['subscribe <flag or *> <env>', 'Get changes to a flag posted here'],
  ['setup', 'Check the Flagsmith connection and environments'],
  ['whoami', 'Show your user ID for the operators and approvers lists'],
  ['help', 'Show this list'],
];

// Private, so asking for help doesn't spam the channel.
export function helpReply(): Reply {
  return {
    visibility: 'private',
    replaceOriginal: false,
    message: {
      tone: 'info',
      title: 'Flagbot commands',
      fields: COMMANDS.map(([usage, description]) => ({ label: usage, value: description })),
      buttons: [],
    },
  };
}
