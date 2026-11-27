import { describe, expect, it } from 'vitest';
import { fromCardData, toCardData } from './card-actions.js';

describe('card actions', () => {
  it('round-trips an approve action through button data', () => {
    const action = { name: 'approve', approvalId: 'a1' } as const;
    expect(toCardData(action)).toEqual({ flagbot: 'approve', approvalId: 'a1' });
    expect(fromCardData(toCardData(action))).toEqual(action);
  });

  it('keeps reading our data when Teams adds its own keys', () => {
    expect(fromCardData({ flagbot: 'reject', approvalId: 'a1', msteams: {} })).toEqual({
      name: 'reject',
      approvalId: 'a1',
    });
  });

  it('ignores data that is not ours or is missing a part', () => {
    expect(fromCardData(undefined)).toBeNull();
    expect(fromCardData('approve')).toBeNull();
    expect(fromCardData({ action: 'approve', approvalId: 'a1' })).toBeNull();
    expect(fromCardData({ flagbot: 'delete', approvalId: 'a1' })).toBeNull();
    expect(fromCardData({ flagbot: 'approve' })).toBeNull();
    expect(fromCardData({ flagbot: 'approve', approvalId: '' })).toBeNull();
  });
});
