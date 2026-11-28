import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { verifySignature } from './verify-signature.js';

const body = Buffer.from('{"event_type":"FLAG_UPDATED"}');

// The same signing as Flagsmith's core/signing.py: HMAC-SHA256 of the body, as hex.
function sign(payload: Buffer, secret: string): string {
  return createHmac('sha256', secret).update(payload).digest('hex');
}

describe('verifySignature', () => {
  it('accepts a body signed with the shared secret', () => {
    expect(verifySignature(body, sign(body, 's3cret'), 's3cret')).toBe(true);
  });

  it('refuses a wrong secret, a changed body, or no signature', () => {
    expect(verifySignature(body, sign(body, 'other'), 's3cret')).toBe(false);
    expect(verifySignature(Buffer.from('{}'), sign(body, 's3cret'), 's3cret')).toBe(false);
    expect(verifySignature(body, undefined, 's3cret')).toBe(false);
  });

  it('refuses a signature that is not hex of the right length', () => {
    expect(verifySignature(body, 'abc', 's3cret')).toBe(false);
    expect(verifySignature(body, 'not hex at all', 's3cret')).toBe(false);
  });
});
