import type { FlagSnapshot } from '../../core/types/index.js';
import { toValue } from './to-domain.js';
import type { RawWebhookPayload, RawWebhookState } from './webhook-payload.js';

// A flag change as the webhook tells it; the environment is still Flagsmith's numeric ID.
export type WebhookChange = {
  environmentId: number;
  flagName: string;
  before: FlagSnapshot;
  after: FlagSnapshot;
  changedBy: string | null;
  at: Date;
};

// Only changes to an environment's default state matter; null for anything else.
export function readWebhook(payload: unknown, receivedAt: Date): WebhookChange | null {
  if (!isPayload(payload) || payload.event_type !== 'FLAG_UPDATED') return null;
  const { new_state: after, previous_state: before } = payload.data;
  if (!isDefaultState(after) || !isDefaultState(before)) return null;
  const at = payload.data.timestamp ? new Date(payload.data.timestamp) : receivedAt;
  return {
    environmentId: after.environment.id,
    flagName: after.feature.name,
    before: toSnapshot(before),
    after: toSnapshot(after),
    changedBy: payload.data.changed_by || null,
    at: Number.isNaN(at.getTime()) ? receivedAt : at,
  };
}

function isPayload(value: unknown): value is RawWebhookPayload {
  if (typeof value !== 'object' || value === null) return false;
  const { event_type, data } = value as Record<string, unknown>;
  return typeof event_type === 'string' && typeof data === 'object' && data !== null;
}

// Identity and segment overrides fire the same webhook, but they don't change what everyone gets.
function isDefaultState(state: RawWebhookState | null | undefined): state is RawWebhookState {
  if (!state || typeof state.enabled !== 'boolean') return false;
  if (typeof state.environment?.id !== 'number' || typeof state.feature?.name !== 'string') {
    return false;
  }
  return isEmpty(state.identity) && isEmpty(state.feature_segment);
}

function isEmpty(value: unknown): boolean {
  return value === null || value === undefined;
}

function toSnapshot(state: RawWebhookState): FlagSnapshot {
  return { enabled: state.enabled, value: toValue(state.feature_state_value) };
}
