// Only the fields Flagbot reads from Flagsmith's Admin API; everything else is ignored.

// Shape of Flagsmith's paged list responses.
export type Paginated<T> = { count: number; next: string | null; results: T[] };

export type RawEnvironment = {
  id: number;
  name: string;
  api_key: string;
  // True when the environment uses feature versioning v2, which Flagbot can't change yet.
  use_v2_feature_versioning?: boolean;
};

export type RawFeature = {
  id: number;
  name: string;
  description: string | null;
  is_archived?: boolean;
};

export type RawFeatureState = {
  id: number;
  feature: number;
  enabled: boolean;
  feature_state_value: string | number | boolean | null;
  // Set when the state is an override for one identity or segment, not the environment default.
  identity: unknown;
  feature_segment: number | null;
};
