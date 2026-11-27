import { describe, expect, it } from 'vitest';
import type { NeutralMessage } from '../../core/types/index.js';
import { helpReply } from '../../core/commands/help.js';
import { renderCard } from './render-card.js';

// A bare message that each test extends with the part it checks.
function message(extra: Partial<NeutralMessage> = {}): NeutralMessage {
  return { tone: 'info', title: 'Checkout', fields: [], buttons: [], ...extra };
}

describe('renderCard', () => {
  it('is a version 1.5 Adaptive Card with the title as fallback text', () => {
    const card = renderCard(message({ title: 'Flag changed' }));
    expect(card).toMatchObject({
      type: 'AdaptiveCard',
      version: '1.5',
      fallbackText: 'Flag changed',
    });
  });

  it('puts a bold title first, coloured by tone', () => {
    const [title] = renderCard(message({ tone: 'danger', title: 'Turned off' })).body;
    expect(title).toMatchObject({
      type: 'TextBlock',
      text: 'Turned off',
      weight: 'Bolder',
      color: 'Attention',
      wrap: true,
    });
  });

  it('gives every tone its own colour', () => {
    const colours = (['info', 'success', 'warning', 'danger'] as const).map(
      (tone) => (renderCard(message({ tone })).body[0] as { color: string }).color,
    );
    expect(new Set(colours).size).toBe(4);
  });

  it('adds the text as a wrapped block', () => {
    const body = renderCard(message({ text: 'Try help' })).body;
    expect(body[1]).toEqual({ type: 'TextBlock', text: 'Try help', wrap: true });
  });

  it('shows fields as facts, with a blank value as (none)', () => {
    const body = renderCard(
      message({
        fields: [
          { label: 'production', value: 'on' },
          { label: 'value', value: ' ' },
        ],
      }),
    ).body;
    expect(body[1]).toEqual({
      type: 'FactSet',
      facts: [
        { title: 'production', value: 'on' },
        { title: 'value', value: '(none)' },
      ],
    });
  });

  it('turns buttons into Action.Execute carrying the approval ID', () => {
    const card = renderCard(
      message({
        buttons: [
          { label: 'Approve', style: 'primary', action: { name: 'approve', approvalId: 'a1' } },
          { label: 'Reject', style: 'danger', action: { name: 'reject', approvalId: 'a1' } },
        ],
      }),
    );
    expect(card.actions).toEqual([
      {
        type: 'Action.Execute',
        title: 'Approve',
        verb: 'flagbot',
        style: 'positive',
        data: { flagbot: 'approve', approvalId: 'a1' },
      },
      {
        type: 'Action.Execute',
        title: 'Reject',
        verb: 'flagbot',
        style: 'destructive',
        data: { flagbot: 'reject', approvalId: 'a1' },
      },
    ]);
  });

  it('adds the link as an Open URL action', () => {
    const card = renderCard(
      message({ link: { label: 'Open in Flagsmith', url: 'http://x/a?b=1' } }),
    );
    expect(card.actions).toEqual([
      { type: 'Action.OpenUrl', title: 'Open in Flagsmith', url: 'http://x/a?b=1' },
    ]);
  });

  it('leaves out actions and facts when there are none', () => {
    const card = renderCard(message());
    expect(card.actions).toBeUndefined();
    expect(card.body).toHaveLength(1);
  });

  it('renders the real help reply', () => {
    const card = renderCard(helpReply().message);
    expect(card.fallbackText).toBe('Flagbot commands');
    expect(JSON.stringify(card.body)).toContain('status &lt;flag&gt;');
  });
});
