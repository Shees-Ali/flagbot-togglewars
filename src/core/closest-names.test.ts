import { describe, expect, it } from 'vitest';
import { closestNames } from './closest-names.js';

describe('closestNames', () => {
  it('finds a name one typo away', () => {
    expect(closestNames('new_chekout', ['new_checkout', 'new_banner'], 5)).toEqual([
      'new_checkout',
    ]);
  });

  it('puts the closest first and respects the limit', () => {
    expect(closestNames('chekout', ['checkouts', 'checkout', 'chckout'], 2)).toEqual([
      'checkout',
      'chckout',
    ]);
  });

  it('ignores case and drops names that are too different', () => {
    expect(closestNames('CHECKOUT', ['checkout', 'payments'], 5)).toEqual(['checkout']);
  });
});
