import { describe, expect, it } from 'vitest';
import { parseCommand } from './parse-command.js';

describe('parseCommand', () => {
  it('lower-cases the name and splits the words', () => {
    expect(parseCommand('  Status   checkout  ')).toEqual({
      name: 'status',
      words: ['checkout'],
      rest: 'checkout',
    });
  });

  it('keeps the rest of the line as typed', () => {
    expect(parseCommand('off checkout prod  Login broke, rolling back').rest).toBe(
      'checkout prod  Login broke, rolling back',
    );
  });

  it('gives an empty name for empty input', () => {
    expect(parseCommand('   ')).toEqual({ name: '', words: [], rest: '' });
  });
});
