import type { NeutralMessage, Place } from '../core/types/index.js';

// Only for pushes nobody asked for; command answers go back as a Reply.
export interface ChatPort {
  post(place: Place, message: NeutralMessage): Promise<void>;
}
