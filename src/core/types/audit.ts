import type { Actor } from './chat.js';

// One line in our audit log, because open-source Flagsmith has none.
export type AuditEntry = {
  at: Date;
  actor: Actor;
  approver: Actor | null;
  action: 'on' | 'off';
  flagName: string;
  environmentKey: string;
  before: boolean;
  after: boolean;
  reason: string | null;
};
