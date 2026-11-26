import type { Place } from './chat.js';

// flagName '*' means every flag in the environment.
export type Subscription = { flagName: string; environmentKey: string; place: Place };
