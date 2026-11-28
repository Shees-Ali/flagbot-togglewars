import { describe, expect, it } from 'vitest';
import { readWebhook } from './read-webhook.js';
import { flagUpdated } from './test-fakes.js';

const receivedAt = new Date('2026-11-29T03:11:00Z');

describe('readWebhook', () => {
  it('reads a dashboard change to the environment default', () => {
    expect(readWebhook(flagUpdated(), receivedAt)).toEqual({
      environmentId: 2,
      flagName: 'new_checkout',
      before: { enabled: true, value: null },
      after: { enabled: false, value: null },
      changedBy: 'ada@example.com',
      at: new Date('2026-11-29T03:10:00.123Z'),
    });
  });

  it('turns values into text, like the Admin API reader', () => {
    const change = readWebhook(
      flagUpdated({ feature_state_value: 1 }, { feature_state_value: 'v2' }),
      receivedAt,
    );
    expect(change?.before.value).toBe('1');
    expect(change?.after.value).toBe('v2');
  });

  it('ignores identity and segment overrides', () => {
    expect(readWebhook(flagUpdated({}, { enabled: false, identity: 12 }), receivedAt)).toBeNull();
    const segment = { segment: { id: 1, name: 'beta' }, priority: 0 };
    expect(
      readWebhook(flagUpdated({}, { enabled: false, feature_segment: segment }), receivedAt),
    ).toBeNull();
  });

  it('ignores deletions, other events and payloads with no previous state', () => {
    expect(readWebhook({ ...flagUpdated(), event_type: 'FLAG_DELETED' }, receivedAt)).toBeNull();
    expect(readWebhook({ event_type: 'AUDIT_LOG_CREATED', data: {} }, receivedAt)).toBeNull();
    const created = flagUpdated();
    delete created.data.previous_state;
    expect(readWebhook(created, receivedAt)).toBeNull();
  });

  it('ignores things that are not Flagsmith payloads', () => {
    expect(readWebhook(null, receivedAt)).toBeNull();
    expect(readWebhook('FLAG_UPDATED', receivedAt)).toBeNull();
    expect(readWebhook({ event_type: 'FLAG_UPDATED' }, receivedAt)).toBeNull();
  });

  it('uses the time received when Flagsmith sends no usable timestamp', () => {
    const blank = flagUpdated();
    blank.data.timestamp = '';
    blank.data.changed_by = '';
    const change = readWebhook(blank, receivedAt);
    expect(change?.at).toEqual(receivedAt);
    expect(change?.changedBy).toBeNull();
  });
});
