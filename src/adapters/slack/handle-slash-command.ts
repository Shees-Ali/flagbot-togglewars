import type { Core } from '../../core/create-core.js';
import { respondWithCore, type Respond } from './respond-with-core.js';
import { commandToChatInput, type SlashCommandPayload } from './to-chat-input.js';

// The parts of Bolt's /flag listener arguments we use, so tests can pass plain fakes.
export type SlashCommandArgs = {
  command: SlashCommandPayload;
  ack: () => Promise<void>;
  respond: Respond;
};

// Acks first: Slack gives up after 3 seconds, and Flagsmith calls can take longer.
export async function handleSlashCommand(
  core: Core,
  { command, ack, respond }: SlashCommandArgs,
): Promise<void> {
  await ack();
  await respondWithCore(core, commandToChatInput(command), respond, '/flag');
}
