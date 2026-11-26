import type { Flag, FlagState } from '../../core/types/index.js';
import type { RawFeature, RawFeatureState } from './flagsmith-responses.js';

export function toFlag(raw: RawFeature): Flag {
  return { id: raw.id, name: raw.name, description: raw.description ?? '' };
}

export function toFlagState(raw: RawFeatureState, environmentKey: string): FlagState {
  return {
    featureStateId: raw.id,
    environmentKey,
    enabled: raw.enabled,
    value: toValue(raw.feature_state_value),
  };
}

// Flagsmith values can be text, numbers or booleans; chat only ever shows text.
export function toValue(value: RawFeatureState['feature_state_value']): string | null {
  if (value === null || value === undefined || value === '') return null;
  return String(value);
}

// The featurestates list mixes in identity and segment overrides; we only want the environment default.
export function isEnvironmentDefault(raw: RawFeatureState): boolean {
  return (raw.identity === null || raw.identity === undefined) && raw.feature_segment === null;
}
