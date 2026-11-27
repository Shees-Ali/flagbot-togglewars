import { describe, expect, it } from 'vitest';
import { formatTime } from './format-time.js';

describe('formatTime', () => {
  it('shows the date and minute in UTC', () => {
    expect(formatTime(new Date('2026-11-27T10:15:42Z'))).toBe('2026-11-27 10:15 UTC');
  });
});
