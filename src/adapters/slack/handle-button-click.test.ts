import { afterEach, describe, expect, it, vi } from 'vitest';
import type { RespondArguments } from '@slack/bolt';
import type { Core } from '../../core/create-core.js';
import type { Reply } from '../../core/types/index.js';
import { handleButtonClick } from './handle-button-click.js';

const body = { user: { id: 'U2', username: 'bo' }, channel: { id: 'C1' } };
const approve = { action_id: 'flagbot_approve', value: 'a1' };

const approved: Reply = {
  visibility: 'channel',
  replaceOriginal: true,
  message: { tone: 'success', title: 'checkout turned on in production', fields: [], buttons: [] },
};

// A core whose handleChat runs the given function, with every call recorded.
function fakeCore(handleChat: Core['handleChat']): Core {
  return { handleChat: vi.fn(handleChat), handleFlagChanged: vi.fn(async () => {}) };
}

// Collects what the handler sends back to Slack.
function recorder() {
  const responses: RespondArguments[] = [];
  return {
    responses,
    respond: async (response: RespondArguments) => {
      responses.push(response);
    },
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('handleButtonClick', () => {
  it('acks before asking the core, so a slow Flagsmith never fails the button', async () => {
    const steps: string[] = [];
    const core = fakeCore(async () => {
      steps.push('core');
      return approved;
    });
    await handleButtonClick(core, {
      body,
      action: approve,
      ack: async () => {
        steps.push('ack');
      },
      respond: async () => {
        steps.push('respond');
      },
    });
    expect(steps).toEqual(['ack', 'core', 'respond']);
  });

  it('sends the click to the core and edits the request with the answer', async () => {
    const core = fakeCore(async () => approved);
    const { responses, respond } = recorder();
    await handleButtonClick(core, { body, action: approve, ack: async () => {}, respond });
    expect(core.handleChat).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'action', action: { name: 'approve', approvalId: 'a1' } }),
    );
    expect(responses[0]).toMatchObject({
      replace_original: true,
      text: 'checkout turned on in production',
    });
  });

  it('acks and ignores a button that is not ours', async () => {
    const core = fakeCore(async () => approved);
    const { responses, respond } = recorder();
    let acked = false;
    await handleButtonClick(core, {
      body,
      action: { action_id: 'other_app', value: 'x' },
      ack: async () => {
        acked = true;
      },
      respond,
    });
    expect(acked).toBe(true);
    expect(core.handleChat).not.toHaveBeenCalled();
    expect(responses).toEqual([]);
  });

  it('keeps the request and shows a private error when the core throws', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const core = fakeCore(async () => {
      throw new Error('Flagsmith is down');
    });
    const { responses, respond } = recorder();
    await handleButtonClick(core, { body, action: approve, ack: async () => {}, respond });
    expect(responses[0]).toMatchObject({ response_type: 'ephemeral', replace_original: false });
  });
});
