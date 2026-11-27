import { describe, expect, it } from 'vitest';
import { readReason } from './read-reason.js';

describe('readReason', () => {
  it('takes everything after the flag and environment', () => {
    expect(readReason('checkout prod checkout errors since 10:00')).toBe(
      'checkout errors since 10:00',
    );
  });

  it('keeps the spacing inside the reason', () => {
    expect(readReason('checkout prod  two  spaces')).toBe('two  spaces');
  });

  it('removes one pair of surrounding quotes', () => {
    expect(readReason('checkout prod "checkout errors"')).toBe('checkout errors');
    expect(readReason("checkout prod 'checkout errors'")).toBe('checkout errors');
  });

  it('removes curly quotes too', () => {
    expect(readReason('checkout prod “checkout errors”')).toBe('checkout errors');
  });

  it('leaves quotes that only appear inside the reason', () => {
    expect(readReason('checkout prod the "new" flow broke')).toBe('the "new" flow broke');
  });

  it('is empty when no reason is given', () => {
    expect(readReason('checkout prod')).toBe('');
    expect(readReason('checkout prod ""')).toBe('');
    expect(readReason('checkout')).toBe('');
  });
});
