import type { RawWebhookPayload, RawWebhookState } from './webhook-payload.js';

// Shaped like Flagsmith's own webhook code (environments/models.py), for the webhook tests; excluded from the build.

export function webhookState(extra: Partial<RawWebhookState> = {}): RawWebhookState {
  return {
    enabled: true,
    environment: { id: 2, name: 'Production' },
    feature: { id: 7, name: 'new_checkout' },
    feature_state_value: null,
    identity: null,
    feature_segment: null,
    ...extra,
  };
}

// Production's new_checkout turned off from the dashboard by ada.
export function flagUpdated(
  before: Partial<RawWebhookState> = {},
  after: Partial<RawWebhookState> = { enabled: false },
): RawWebhookPayload {
  return {
    event_type: 'FLAG_UPDATED',
    data: {
      changed_by: 'ada@example.com',
      timestamp: '2026-11-29T03:10:00.123456Z',
      previous_state: webhookState(before),
      new_state: webhookState(after),
    },
  };
}
