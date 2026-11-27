import type { Actor, Approval, ApprovalStatus, Place, Platform } from '../../core/types/index.js';

// An approvals row as SQLite returns it.
export type ApprovalRow = {
  id: string;
  flag_id: number;
  flag_name: string;
  environment_key: string;
  requested_by: string;
  place: string;
  status: string;
  created_at: string;
  expires_at: string;
  resolved_by: string | null;
  resolved_at: string | null;
};

// The place columns of a subscriptions row; thread_id is '' when there is no thread.
export type PlaceRow = { platform: string; conversation_id: string; thread_id: string };

export function toApproval(row: ApprovalRow): Approval {
  return {
    id: row.id,
    flagId: row.flag_id,
    flagName: row.flag_name,
    environmentKey: row.environment_key,
    requestedBy: JSON.parse(row.requested_by) as Actor,
    place: JSON.parse(row.place) as Place,
    // Only the store writes this column, so it always holds one of the known states.
    status: row.status as ApprovalStatus,
    createdAt: new Date(row.created_at),
    expiresAt: new Date(row.expires_at),
    resolvedBy: row.resolved_by ? (JSON.parse(row.resolved_by) as Actor) : null,
    resolvedAt: row.resolved_at ? new Date(row.resolved_at) : null,
  };
}

export function toPlace(row: PlaceRow): Place {
  return {
    platform: row.platform as Platform,
    conversationId: row.conversation_id,
    ...(row.thread_id ? { threadId: row.thread_id } : {}),
  };
}
