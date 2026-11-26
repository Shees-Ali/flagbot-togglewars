import type { FlagChangedEvent } from '../core/types/index.js';

// Where flag change events come from; the webhook receiver implements it.
export interface EventsPort {
  onFlagChanged(handler: (event: FlagChangedEvent) => Promise<void>): void;
}
