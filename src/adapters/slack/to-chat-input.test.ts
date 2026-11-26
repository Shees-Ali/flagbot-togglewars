import { describe, expect, it } from 'vitest';
import { commandToChatInput } from './to-chat-input.js';

describe('commandToChatInput', () => {
  it('passes the raw text, user and channel to the core', () => {
    const input = commandToChatInput({
      user_id: 'U123',
      user_name: 'ada',
      channel_id: 'C456',
      text: 'off checkout prod "checkout errors"',
    });
    expect(input).toEqual({
      kind: 'text',
      actor: { platform: 'slack', userId: 'U123', displayName: 'ada' },
      place: { platform: 'slack', conversationId: 'C456' },
      text: 'off checkout prod "checkout errors"',
    });
  });

  it('keeps the raw Slack user ID; the core adds the slack: prefix', () => {
    const input = commandToChatInput({
      user_id: 'U9',
      user_name: 'bo',
      channel_id: 'C1',
      text: '',
    });
    expect(input.actor.userId).toBe('U9');
  });
});
