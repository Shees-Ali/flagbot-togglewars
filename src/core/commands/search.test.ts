import { describe, expect, it } from 'vitest';
import type { FlagsPort } from '../../ports/index.js';
import type { Flag } from '../types/index.js';
import { SEARCH_LIMIT, searchReply } from './search.js';

const flag = (name: string, description = ''): Flag => ({ id: 1, name, description });

// Only searchFlags is used; it records the limit it was asked for.
function fakeFlags(results: Flag[]) {
  const limits: number[] = [];
  const flags = {
    searchFlags: async (_text: string, limit: number) => {
      limits.push(limit);
      return results;
    },
  } as Pick<FlagsPort, 'searchFlags'> as FlagsPort;
  return { flags, limits };
}

describe('searchReply', () => {
  it('lists matching flags with their descriptions, privately', async () => {
    const { flags, limits } = fakeFlags([flag('checkout', 'New flow'), flag('checkout_v2')]);
    const reply = await searchReply(flags, 'check');
    expect(limits).toEqual([SEARCH_LIMIT]);
    expect(reply.visibility).toBe('private');
    expect(reply.message.title).toBe('Flags matching "check"');
    expect(reply.message.fields).toEqual([
      { label: 'checkout', value: 'New flow' },
      { label: 'checkout_v2', value: '' },
    ]);
    expect(reply.message).not.toHaveProperty('text');
  });

  it('says so when nothing matches', async () => {
    const reply = await searchReply(fakeFlags([]).flags, 'zzz');
    expect(reply.message.tone).toBe('info');
    expect(reply.message.title).toBe('No flags match "zzz"');
  });

  it('hints at a longer search when the list is full', async () => {
    const many = Array.from({ length: SEARCH_LIMIT }, (_, i) => flag(`flag_${i}`));
    const reply = await searchReply(fakeFlags(many).flags, 'flag');
    expect(reply.message.text).toBe('Showing the first 10. Try a longer search.');
  });

  it('explains the usage when no text is given', async () => {
    const reply = await searchReply(fakeFlags([]).flags, '');
    expect(reply.message.tone).toBe('danger');
    expect(reply.message.title).toBe('Usage: `search <text>`');
  });
});
