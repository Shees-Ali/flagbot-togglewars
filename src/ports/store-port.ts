import type {
  Actor,
  Approval,
  ApprovalOutcome,
  AuditEntry,
  NewApproval,
  Place,
  Subscription,
} from '../core/types/index.js';

// How the core saves approvals, audit entries and subscriptions; the storage adapter implements it.
export interface StorePort {
  createApproval(request: NewApproval): Promise<Approval>;
  getApproval(id: string): Promise<Approval | null>;
  // True only for the first caller while the request is still pending, so double clicks are safe.
  resolveApproval(
    id: string,
    outcome: ApprovalOutcome,
    by: Actor | null,
    at: Date,
  ): Promise<boolean>;
  appendAudit(entry: AuditEntry): Promise<void>;
  addSubscription(subscription: Subscription): Promise<void>;
  findSubscribers(flagName: string, environmentKey: string): Promise<Place[]>;
}
