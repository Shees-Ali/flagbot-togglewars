import { describe, expect, it } from 'vitest';
import type { FlagChangedEvent } from '../types/index.js';
import { flagChangedMessage } from './flag-changed-message.js';

// A dashboard change turning checkout off; tests override the part they check.
function event(extra: Partial<FlagChangedEvent> = {}): FlagChangedEvent {
  return {
    environmentKey: 'prod-key',
    flagName: 'checkout',
    before: { enabled: true, value: null },
    after: { enabled: false, value: null },
    changedBy: 'ada@example.com',
    at: new Date('2026-11-29T03:00:00Z'),
    ...extra,
  };
}

describe('flagChangedMessage', () => {
  it('says what was switched, by whom and when', () => {
    expect(flagChangedMessage(event(), 'production', 'http://localhost:8000')).toEqual({
      tone: 'danger',
      title: 'checkout turned off in production',
      fields: [
        { label: 'Changed by', value: 'ada@example.com' },
        { label: 'Change', value: 'on → off' },
        { label: 'Time', value: '2026-11-29 03:00 UTC' },
      ],
      buttons: [],
      link: { label: 'Open in Flagsmith', url: 'http://localhost:8000' },
    });
  });

  it('is good news when a flag turns on', () => {
    const message = flagChangedMessage(
      event({ before: { enabled: false, value: null }, after: { enabled: true, value: null } }),
      'production',
      'http://x',
    );
    expect(message.tone).toBe('success');
    expect(message.title).toBe('checkout turned on in production');
  });

  it('shows a value change, with a blank value as (none)', () => {
    const message = flagChangedMessage(
      event({ before: { enabled: true, value: '' }, after: { enabled: true, value: 'v2' } }),
      'production',
      'http://x',
    );
    expect(message.tone).toBe('info');
    expect(message.title).toBe('checkout changed in production');
    expect(message.fields).toContainEqual({ label: 'Value', value: '(none) → v2' });
  });

  it('says Unknown when Flagsmith does not name who changed it', () => {
    const message = flagChangedMessage(event({ changedBy: null }), 'production', 'http://x');
    expect(message.fields[0]).toEqual({ label: 'Changed by', value: 'Unknown' });
  });
});
