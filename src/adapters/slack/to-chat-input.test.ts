import { describe, expect, it } from 'vitest';
import { buttonToChatInput, commandToChatInput } from './to-chat-input.js';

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

describe('buttonToChatInput', () => {
  const body = {
    user: { id: 'U2', username: 'bo' },
    channel: { id: 'C456' },
    message: { ts: '1732700100.000200' },
  };

  it('turns a click on Approve into an approve action from that person, in that channel', () => {
    const input = buttonToChatInput(body, { action_id: 'flagbot_approve', value: 'a1' });
    expect(input).toEqual({
      kind: 'action',
      actor: { platform: 'slack', userId: 'U2', displayName: 'bo' },
      place: { platform: 'slack', conversationId: 'C456' },
      action: { name: 'approve', approvalId: 'a1' },
    });
  });

  it('keeps the thread when the request was posted in one', () => {
    const input = buttonToChatInput(
      { ...body, message: { ts: '1732700100.000200', thread_ts: '1732700000.000100' } },
      { action_id: 'flagbot_reject', value: 'a1' },
    );
    expect(input?.place.threadId).toBe('1732700000.000100');
  });

  it('prefers the display name when Slack sends one', () => {
    const input = buttonToChatInput(
      { ...body, user: { id: 'U2', name: 'Bo B', username: 'bo' } },
      { action_id: 'flagbot_approve', value: 'a1' },
    );
    expect(input?.actor.displayName).toBe('Bo B');
  });

  it('ignores buttons that are not ours, and clicks with no request ID or channel', () => {
    expect(buttonToChatInput(body, { action_id: 'other_app', value: 'a1' })).toBeNull();
    expect(buttonToChatInput(body, { action_id: 'flagbot_approve' })).toBeNull();
    const noChannel = { user: body.user };
    expect(buttonToChatInput(noChannel, { action_id: 'flagbot_approve', value: 'a1' })).toBeNull();
  });
});
