import { describe, expect, it } from 'vitest';
import type { Reply } from '../../core/types/index.js';
import { failureResponse, toSlackResponse } from './to-slack-response.js';

// A reply with a fixed message; tests change only visibility and replaceOriginal.
function reply(visibility: Reply['visibility'], replaceOriginal: boolean): Reply {
  return {
    visibility,
    replaceOriginal,
    message: { tone: 'info', title: 'Hi', fields: [], buttons: [] },
  };
}

describe('toSlackResponse', () => {
  it('sends private replies as ephemeral', () => {
    const response = toSlackResponse(reply('private', false));
    expect(response.response_type).toBe('ephemeral');
    expect(response.replace_original).toBe(false);
  });

  it('sends channel replies to everyone in the channel', () => {
    expect(toSlackResponse(reply('channel', false)).response_type).toBe('in_channel');
  });

  it('edits the clicked message in place without changing who sees it', () => {
    const response = toSlackResponse(reply('channel', true));
    expect(response.replace_original).toBe(true);
    expect(response.response_type).toBeUndefined();
  });

  it('includes the rendered text and blocks', () => {
    expect(toSlackResponse(reply('private', false))).toMatchObject({
      text: 'Hi',
      blocks: [{ type: 'section' }],
    });
  });
});

describe('failureResponse', () => {
  it('is a private danger message that leaves the original alone', () => {
    const response = failureResponse();
    expect(response.response_type).toBe('ephemeral');
    expect(response.replace_original).toBe(false);
    expect(response.text).toBe("Flagbot couldn't finish that");
  });
});
