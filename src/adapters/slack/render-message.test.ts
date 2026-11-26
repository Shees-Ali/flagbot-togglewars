import { describe, expect, it } from 'vitest';
import type { NeutralMessage } from '../../core/types/index.js';
import { helpReply } from '../../core/commands/help.js';
import { renderMessage } from './render-message.js';

// A bare message that each test extends with the part it checks.
function message(extra: Partial<NeutralMessage> = {}): NeutralMessage {
  return { tone: 'info', title: 'Checkout', fields: [], buttons: [], ...extra };
}

// The rendered blocks as plain JSON, so tests can read any block's text without type narrowing.
function blocksOf(input: NeutralMessage): Record<string, unknown>[] {
  return JSON.parse(JSON.stringify(renderMessage(input).blocks));
}

describe('renderMessage', () => {
  it('puts the tone emoji and bold title first', () => {
    const [title] = blocksOf(message({ tone: 'danger', title: 'Turned off' }));
    expect(title).toEqual({
      type: 'section',
      text: { type: 'mrkdwn', text: ':red_circle: *Turned off*' },
    });
  });

  it('gives every tone its own emoji', () => {
    const titles = (['info', 'success', 'warning', 'danger'] as const).map((tone) =>
      JSON.stringify(blocksOf(message({ tone }))[0]),
    );
    expect(new Set(titles).size).toBe(4);
  });

  it('uses the title as the fallback text for notifications', () => {
    expect(renderMessage(message({ title: 'Flag changed' })).text).toBe('Flag changed');
  });

  it('adds the text as its own section', () => {
    const blocks = blocksOf(message({ text: 'Try `help`' }));
    expect(blocks[1]).toEqual({ type: 'section', text: { type: 'mrkdwn', text: 'Try `help`' } });
  });

  it('escapes mentions and links in anything from the core', () => {
    const rendered = renderMessage(message({ title: '<!channel> & co', text: '<@U1>' }));
    expect(JSON.stringify(rendered)).not.toContain('<!channel>');
    expect(JSON.stringify(rendered)).toContain('&lt;!channel&gt; &amp; co');
    expect(JSON.stringify(rendered)).toContain('&lt;@U1&gt;');
  });

  it('shows fields as bold label over value', () => {
    const blocks = blocksOf(message({ fields: [{ label: 'production', value: 'on' }] }));
    expect(blocks[1]).toEqual({
      type: 'section',
      fields: [{ type: 'mrkdwn', text: '*production*\non' }],
    });
  });

  it('splits more than 10 fields across sections', () => {
    const fields = Array.from({ length: 11 }, (_, i) => ({ label: `env${i}`, value: 'off' }));
    const sections = blocksOf(message({ fields })).slice(1);
    expect(sections).toHaveLength(2);
    expect((sections[0]?.fields as unknown[]).length).toBe(10);
    expect((sections[1]?.fields as unknown[]).length).toBe(1);
  });

  it('shows an empty value as (none), since Slack rejects empty text', () => {
    const blocks = blocksOf(message({ fields: [{ label: 'value', value: '' }] }));
    expect(JSON.stringify(blocks[1])).toContain('*value*\\n(none)');
  });

  it('cuts long field text to Slack limits', () => {
    const blocks = blocksOf(message({ fields: [{ label: 'reason', value: 'x'.repeat(5000) }] }));
    const [field] = blocks[1]?.fields as { text: string }[];
    expect(field?.text.length).toBe(2000);
    expect(field?.text.endsWith('…')).toBe(true);
  });

  it('turns buttons into an actions block carrying the approval ID', () => {
    const blocks = blocksOf(
      message({
        buttons: [
          { label: 'Approve', style: 'primary', action: { name: 'approve', approvalId: 'a1' } },
          { label: 'Reject', style: 'danger', action: { name: 'reject', approvalId: 'a1' } },
        ],
      }),
    );
    expect(blocks[1]).toEqual({
      type: 'actions',
      elements: [
        {
          type: 'button',
          action_id: 'flagbot_approve',
          value: 'a1',
          style: 'primary',
          text: { type: 'plain_text', text: 'Approve' },
        },
        {
          type: 'button',
          action_id: 'flagbot_reject',
          value: 'a1',
          style: 'danger',
          text: { type: 'plain_text', text: 'Reject' },
        },
      ],
    });
  });

  it('adds no actions block when there are no buttons', () => {
    const types = blocksOf(message()).map((block) => block.type);
    expect(types).not.toContain('actions');
  });

  it('shows the link as a plain link in a context block', () => {
    const blocks = blocksOf(
      message({ link: { label: 'Open in Flagsmith', url: 'http://localhost:8000/a?b=1&c=2' } }),
    );
    expect(blocks[1]).toEqual({
      type: 'context',
      elements: [
        { type: 'mrkdwn', text: '<http://localhost:8000/a?b=1&amp;c=2|Open in Flagsmith>' },
      ],
    });
  });

  it('renders the real help reply', () => {
    const rendered = renderMessage(helpReply().message);
    expect(rendered.text).toBe('Flagbot commands');
    expect(JSON.stringify(rendered.blocks)).toContain('status &lt;flag&gt;');
  });
});
