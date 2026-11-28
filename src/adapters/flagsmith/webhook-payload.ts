import type { RawFeatureState } from './flagsmith-responses.js';

// Only the fields Flagbot reads from a Flagsmith environment webhook; everything else is ignored.
export type RawWebhookState = {
  enabled: boolean;
  environment: { id: number; name: string };
  feature: { id: number; name: string };
  feature_state_value: RawFeatureState['feature_state_value'];
  // Set when the change is to one identity's or segment's override, not the environment default.
  identity?: unknown;
  feature_segment?: unknown;
};

export type RawWebhookPayload = {
  event_type: string;
  data: {
    changed_by?: string | null;
    timestamp?: string;
    new_state?: RawWebhookState | null;
    previous_state?: RawWebhookState | null;
  };
};
