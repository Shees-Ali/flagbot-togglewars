import type { RespondArguments } from '@slack/bolt';
import type { Core } from '../../core/create-core.js';
import { logFailure } from './log-failure.js';
import { commandToChatInput, type SlashCommandPayload } from './to-chat-input.js';
import { failureResponse, toSlackResponse } from './to-slack-response.js';

// The parts of Bolt's /flag listener arguments we use, so tests can pass plain fakes.
export type SlashCommandArgs = {
  command: SlashCommandPayload;
  ack: () => Promise<void>;
  respond: (response: RespondArguments) => Promise<unknown>;
};

// Acks first: Slack gives up after 3 seconds, and Flagsmith calls can take longer.
export async function handleSlashCommand(
  core: Core,
  { command, ack, respond }: SlashCommandArgs,
): Promise<void> {
  await ack();
  try {
    const reply = await core.handleChat(commandToChatInput(command));
    await respond(toSlackResponse(reply));
  } catch (error) {
    logFailure('/flag', error);
    await respond(failureResponse());
  }
}
