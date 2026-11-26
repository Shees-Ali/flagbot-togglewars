import type { Actor, Place } from './chat.js';

// A request starts pending and ends in exactly one of the other states.
export type ApprovalStatus = 'pending' | 'approved' | 'rejected' | 'expired';

// A request to turn a flag on in production, waiting for a second person.
export type Approval = {
  id: string;
  flagId: number;
  flagName: string;
  environmentKey: string;
  requestedBy: Actor;
  place: Place;
  status: ApprovalStatus;
  createdAt: Date;
  expiresAt: Date;
  resolvedBy: Actor | null;
  resolvedAt: Date | null;
};

// What the core passes in; the store fills in id, status and resolution.
export type NewApproval = Omit<Approval, 'id' | 'status' | 'resolvedBy' | 'resolvedAt'>;

// How a pending request can end.
export type ApprovalOutcome = Exclude<ApprovalStatus, 'pending'>;
