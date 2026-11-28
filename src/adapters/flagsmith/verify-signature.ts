import { createHmac, timingSafeEqual } from 'node:crypto';

// Flagsmith signs the raw body with HMAC-SHA256 and the webhook's secret, sent as hex in X-Flagsmith-Signature.
export function verifySignature(
  rawBody: Buffer,
  signature: string | undefined,
  secret: string,
): boolean {
  if (!signature) return false;
  const expected = createHmac('sha256', secret).update(rawBody).digest();
  const given = Buffer.from(signature.trim(), 'hex');
  // timingSafeEqual needs equal lengths, and a constant-time compare stops guessing byte by byte.
  return given.length === expected.length && timingSafeEqual(given, expected);
}
