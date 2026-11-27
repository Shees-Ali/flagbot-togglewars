import type { Core } from '../../core/create-core.js';
import { respondWithCore, type Respond } from './respond-with-core.js';
import { buttonToChatInput, type ButtonClickBody, type ClickedButton } from './to-chat-input.js';

// The parts of Bolt's button listener arguments we use, so tests can pass plain fakes.
export type ButtonClickArgs = {
  body: ButtonClickBody;
  action: ClickedButton;
  ack: () => Promise<void>;
  respond: Respond;
};

// Acks first, as for /flag: after 3 seconds Slack marks the button as failed.
export async function handleButtonClick(
  core: Core,
  { body, action, ack, respond }: ButtonClickArgs,
): Promise<void> {
  await ack();
  const input = buttonToChatInput(body, action);
  if (!input) return;
  await respondWithCore(core, input, respond, 'button click');
}
