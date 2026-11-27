import { describe, expect, it } from 'vitest';
import { cardActionToChatInput, cleanText, messageToChatInput } from './to-chat-input.js';

const from = { id: '29:bot-scoped', aadObjectId: 'aad-1', name: 'Ada' };
const conversation = { id: 'conv-1' };

describe('messageToChatInput', () => {
  it('passes the text, person and conversation to the core', () => {
    expect(messageToChatInput({ from, conversation, text: 'status checkout' })).toEqual({
      kind: 'text',
      actor: { platform: 'teams', userId: 'aad-1', displayName: 'Ada' },
      place: { platform: 'teams', conversationId: 'conv-1' },
      text: 'status checkout',
    });
  });

  it('falls back to the Teams user ID when there is no aadObjectId', () => {
    const input = messageToChatInput({ from: { id: '29:x' }, conversation, text: 'whoami' });
    expect(input.actor).toEqual({ platform: 'teams', userId: '29:x', displayName: '29:x' });
  });

  it('keeps the thread for a reply in a channel', () => {
    const input = messageToChatInput({
      from,
      conversation,
      text: 'help',
      channelData: { replyChain: { id: 'root-1' } },
    });
    expect(input.place.threadId).toBe('root-1');
  });

  it('treats a message with no text as empty', () => {
    expect(messageToChatInput({ from, conversation })).toMatchObject({ kind: 'text', text: '' });
  });
});

describe('cleanText', () => {
  it('removes leftover mentions and spacing', () => {
    expect(cleanText('<at>Flagbot</at> status checkout')).toBe('status checkout');
    expect(cleanText('@Flagbot  off checkout dev broken')).toBe('off checkout dev broken');
    expect(cleanText('&nbsp;help ')).toBe('help');
  });

  it('keeps an @ inside a quoted reason', () => {
    expect(cleanText('off checkout prod "errors at @noon"')).toBe(
      'off checkout prod "errors at @noon"',
    );
  });
});

describe('cardActionToChatInput', () => {
  it('turns a click on Approve into an approve action from that person', () => {
    const input = cardActionToChatInput({
      from,
      conversation,
      value: { action: { data: { flagbot: 'approve', approvalId: 'a1' } } },
    });
    expect(input).toEqual({
      kind: 'action',
      actor: { platform: 'teams', userId: 'aad-1', displayName: 'Ada' },
      place: { platform: 'teams', conversationId: 'conv-1' },
      action: { name: 'approve', approvalId: 'a1' },
    });
  });

  it('ignores a click on a card that is not ours', () => {
    const click = { from, conversation, value: { action: { data: { x: 1 } } } };
    expect(cardActionToChatInput(click)).toBeNull();
  });
});
