import { describe, expect, it } from 'vitest';
import type { RawFeatureState } from './flagsmith-responses.js';
import { isEnvironmentDefault, toFlag, toFlagState, toValue } from './to-domain.js';

// A plain environment-default state; tests override only the fields they care about.
function state(overrides: Partial<RawFeatureState> = {}): RawFeatureState {
  return {
    id: 1,
    feature: 5,
    enabled: true,
    feature_state_value: null,
    identity: null,
    feature_segment: null,
    ...overrides,
  };
}

describe('toValue', () => {
  it('turns every Flagsmith value type into text', () => {
    expect(toValue('blue')).toBe('blue');
    expect(toValue(42)).toBe('42');
    expect(toValue(false)).toBe('false');
  });

  it('treats null and empty text as no value', () => {
    expect(toValue(null)).toBeNull();
    expect(toValue('')).toBeNull();
  });
});

describe('isEnvironmentDefault', () => {
  it('accepts the environment default', () => {
    expect(isEnvironmentDefault(state())).toBe(true);
  });

  it('rejects identity and segment overrides', () => {
    expect(isEnvironmentDefault(state({ identity: { id: 3 } }))).toBe(false);
    expect(isEnvironmentDefault(state({ feature_segment: 9 }))).toBe(false);
  });
});

describe('mappers', () => {
  it('maps a feature, using empty text for a missing description', () => {
    expect(toFlag({ id: 5, name: 'checkout', description: null })).toEqual({
      id: 5,
      name: 'checkout',
      description: '',
    });
  });

  it('maps a feature state with its environment key', () => {
    expect(toFlagState(state({ id: 50, feature_state_value: 3 }), 'dev-key')).toEqual({
      featureStateId: 50,
      environmentKey: 'dev-key',
      enabled: true,
      value: '3',
    });
  });
});
