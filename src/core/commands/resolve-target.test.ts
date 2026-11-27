import { describe, expect, it } from 'vitest';
import { fakeFlags, testDeps } from '../test-fakes.js';
import { isReply } from './is-reply.js';
import { resolveTarget } from './resolve-target.js';

describe('resolveTarget', () => {
  it('finds the flag, the environment and its current state', async () => {
    const target = await resolveTarget(testDeps(), 'checkout', 'Production');
    if (isReply(target)) throw new Error('expected a target');
    expect(target.flag.name).toBe('checkout');
    expect(target.environment).toEqual({ name: 'production', key: 'prod-key', isProduction: true });
    expect(target.state.enabled).toBe(false);
  });

  it('suggests close names for an unknown flag', async () => {
    const reply = await resolveTarget(testDeps(), 'chekout', 'dev');
    if (!isReply(reply)) throw new Error('expected a reply');
    expect(reply.message.title).toBe('No flag named chekout');
    expect(reply.message.text).toBe('Did you mean: checkout?');
  });

  it('lists the real environments for an unknown one', async () => {
    const reply = await resolveTarget(testDeps(), 'checkout', 'staging');
    if (!isReply(reply)) throw new Error('expected a reply');
    expect(reply.message.title).toBe('No environment named staging');
    expect(reply.message.text).toBe('Flagsmith has: dev, production.');
  });

  it('says so when the flag has no state in that environment', async () => {
    const deps = testDeps({ flags: fakeFlags({ 'dev-key': true }) });
    const reply = await resolveTarget(deps, 'checkout', 'production');
    if (!isReply(reply)) throw new Error('expected a reply');
    expect(reply.message.title).toBe('checkout has no state in production');
  });
});
