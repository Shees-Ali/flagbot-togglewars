import { describe, expect, it } from 'vitest';
import { escapeCardText } from './escape-card-text.js';

describe('escapeCardText', () => {
  it('sends angle brackets and ampersands as entities so Teams shows them', () => {
    expect(escapeCardText('status <flag> & co')).toBe('status &lt;flag&gt; &amp; co');
  });

  it('leaves plain text alone', () => {
    expect(escapeCardText('off checkout prod "errors"')).toBe('off checkout prod "errors"');
  });
});
