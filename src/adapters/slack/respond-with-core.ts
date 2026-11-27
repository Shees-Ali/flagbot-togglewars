import type { RespondArguments } from '@slack/bolt';
import type { Core } from '../../core/create-core.js';
import type { ChatInput } from '../../core/types/index.js';
import { logFailure } from './log-failure.js';
import { failureResponse, toSlackResponse } from './to-slack-response.js';

export type Respond = (response: RespondArguments) => Promise<unknown>;

// Asks the core and sends its answer; a real failure shows a private generic error, details go to the logs.
export async function respondWithCore(
  core: Core,
  input: ChatInput,
  respond: Respond,
  where: string,
): Promise<void> {
  try {
    const reply = await core.handleChat(input);
    await respond(toSlackResponse(reply));
  } catch (error) {
    logFailure(where, error);
    await respond(failureResponse());
  }
}
