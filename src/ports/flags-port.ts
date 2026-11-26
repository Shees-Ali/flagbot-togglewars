import type { Flag, FlagState } from '../core/types/index.js';

// How the core reads and changes flags; the Flagsmith adapter implements it.
export interface FlagsPort {
  listEnvironments(): Promise<{ name: string; key: string }[]>;
  findFlag(name: string): Promise<Flag | null>;
  searchFlags(text: string, limit: number): Promise<Flag[]>;
  getStates(flagId: number): Promise<FlagState[]>;
  getState(flagId: number, environmentKey: string): Promise<FlagState | null>;
  setEnabled(environmentKey: string, featureStateId: number, enabled: boolean): Promise<FlagState>;
}
