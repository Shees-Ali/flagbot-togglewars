import { randomBytes } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { Approval, NewApproval } from '../../core/types/index.js';
import type { StorePort } from '../../ports/index.js';
import { toApproval, toPlace, type ApprovalRow, type PlaceRow } from './to-domain.js';

// Saves approvals, audit entries and subscriptions in SQLite.
export function createSqliteStore(db: DatabaseSync): StorePort {
  return {
    async createApproval(request) {
      try {
        return insertApproval(db, request);
      } catch {
        // A clash of two random IDs is very unlikely; one retry with a fresh ID covers it.
        return insertApproval(db, request);
      }
    },

    async getApproval(id) {
      const row = db.prepare('SELECT * FROM approvals WHERE id = ?').get(id);
      return row ? toApproval(row as ApprovalRow) : null;
    },

    async resolveApproval(id, outcome, by, at) {
      // One conditional UPDATE, so only the first of two quick clicks changes the row.
      const result = db
        .prepare(
          `UPDATE approvals SET status = ?, resolved_by = ?, resolved_at = ?
           WHERE id = ? AND status = 'pending'`,
        )
        .run(outcome, by ? JSON.stringify(by) : null, at.toISOString(), id);
      return Number(result.changes) === 1;
    },

    async appendAudit(entry) {
      db.prepare(
        `INSERT INTO audit_log
           (at, actor, approver, action, flag_name, environment_key, before, after, reason)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        entry.at.toISOString(),
        JSON.stringify(entry.actor),
        entry.approver ? JSON.stringify(entry.approver) : null,
        entry.action,
        entry.flagName,
        entry.environmentKey,
        entry.before ? 1 : 0,
        entry.after ? 1 : 0,
        entry.reason,
      );
    },

    async addSubscription({ flagName, environmentKey, place }) {
      // OR IGNORE: subscribing the same channel twice keeps one row.
      db.prepare(
        `INSERT OR IGNORE INTO subscriptions
           (flag_name, environment_key, platform, conversation_id, thread_id)
         VALUES (?, ?, ?, ?, ?)`,
      ).run(flagName, environmentKey, place.platform, place.conversationId, place.threadId ?? '');
    },

    async findSubscribers(flagName, environmentKey) {
      // DISTINCT: a channel subscribed to both this flag and '*' hears about it once.
      const rows = db
        .prepare(
          `SELECT DISTINCT platform, conversation_id, thread_id FROM subscriptions
           WHERE environment_key = ? AND (flag_name = ? OR flag_name = '*')`,
        )
        .all(environmentKey, flagName);
      return rows.map((row) => toPlace(row as PlaceRow));
    },
  };
}

function insertApproval(db: DatabaseSync, request: NewApproval): Approval {
  const approval: Approval = {
    ...request,
    // Short enough to type as `approve <id>`.
    id: randomBytes(4).toString('hex'),
    status: 'pending',
    resolvedBy: null,
    resolvedAt: null,
  };
  db.prepare(
    `INSERT INTO approvals
       (id, flag_id, flag_name, environment_key, requested_by, place, status, created_at, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    approval.id,
    approval.flagId,
    approval.flagName,
    approval.environmentKey,
    JSON.stringify(approval.requestedBy),
    JSON.stringify(approval.place),
    approval.status,
    approval.createdAt.toISOString(),
    approval.expiresAt.toISOString(),
  );
  return approval;
}
