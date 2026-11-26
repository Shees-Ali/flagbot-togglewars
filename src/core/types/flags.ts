// A Flagsmith environment, e.g. dev or production, and whether we treat it as production.
export type Environment = { name: string; key: string; isProduction: boolean };

// A Flagsmith feature (flag) as the core sees it.
export type Flag = { id: number; name: string; description: string };

// A flag's on/off and value in one environment; featureStateId is what we PATCH to change it.
export type FlagState = {
  featureStateId: number;
  environmentKey: string;
  enabled: boolean;
  value: string | null;
};

// On/off and value at one moment, used for before and after.
export type FlagSnapshot = { enabled: boolean; value: string | null };

// Sent when Flagsmith tells us (by webhook) that a flag changed.
export type FlagChangedEvent = {
  environmentKey: string;
  flagName: string;
  before: FlagSnapshot;
  after: FlagSnapshot;
  changedBy: string | null;
  at: Date;
};
