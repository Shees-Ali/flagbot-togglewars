import { afterEach, describe, expect, it, vi } from 'vitest';
import type { RespondArguments } from '@slack/bolt';
import type { Core } from '../../core/create-core.js';
import type { Reply } from '../../core/types/index.js';
import { handleSlashCommand } from './handle-slash-command.js';

const command = { user_id: 'U1', user_name: 'ada', channel_id: 'C1', text: 'help' };

const helpLike: Reply = {
  visibility: 'private',
  replaceOriginal: false,
  message: { tone: 'info', title: 'Flagbot commands', fields: [], buttons: [] },
};

// A core whose handleChat runs the given function, with every call recorded.
function fakeCore(handleChat: Core['handleChat']): Core {
  return { handleChat: vi.fn(handleChat), handleFlagChanged: vi.fn(async () => {}) };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('handleSlashCommand', () => {
  it('acks before asking the core, so slow Flagsmith calls never time out', async () => {
    const steps: string[] = [];
    const core = fakeCore(async () => {
      steps.push('core');
      return helpLike;
    });
    await handleSlashCommand(core, {
      command,
      ack: async () => {
        steps.push('ack');
      },
      respond: async () => {
        steps.push('respond');
      },
    });
    expect(steps).toEqual(['ack', 'core', 'respond']);
  });

  it('passes the command text to the core and responds with the rendered reply', async () => {
    const core = fakeCore(async () => helpLike);
    const responses: RespondArguments[] = [];
    await handleSlashCommand(core, {
      command,
      ack: async () => {},
      respond: async (response) => {
        responses.push(response);
      },
    });
    expect(core.handleChat).toHaveBeenCalledWith(expect.objectContaining({ text: 'help' }));
    expect(responses[0]).toMatchObject({ response_type: 'ephemeral', text: 'Flagbot commands' });
  });

  it('shows a private generic error and logs the cause when the core throws', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const core = fakeCore(async () => {
      throw new Error('Flagsmith is down');
    });
    const responses: RespondArguments[] = [];
    await handleSlashCommand(core, {
      command,
      ack: async () => {},
      respond: async (response) => {
        responses.push(response);
      },
    });
    expect(responses[0]).toMatchObject({
      response_type: 'ephemeral',
      text: "Flagbot couldn't finish that",
    });
    expect(log).toHaveBeenCalledWith(expect.stringContaining('Flagsmith is down'));
  });
});
