import type { Actor, Approval, CoreConfig } from './types/index.js';

// How people are written in FLAGBOT_OPERATORS and FLAGBOT_APPROVERS, e.g. slack:U123.
export function userKey(actor: Pick<Actor, 'platform' | 'userId'>): string {
  return `${actor.platform}:${actor.userId}`;
}

// Exact match: Slack and Teams IDs are case-sensitive, and the platform keeps two users with the same ID apart.
export function isOperator(config: CoreConfig, actor: Actor): boolean {
  return config.operators.includes(userKey(actor));
}

export function isApprover(config: CoreConfig, actor: Actor): boolean {
  return config.approvers.includes(userKey(actor));
}

// A production request nobody else could approve would only sit there until it expires.
export function hasOtherApprover(config: CoreConfig, actor: Actor): boolean {
  return config.approvers.some((approver) => approver !== userKey(actor));
}

// A second person is the whole point of an approval, so the requester can never approve their own.
export function canApprove(config: CoreConfig, approval: Approval, actor: Actor): boolean {
  return isApprover(config, actor) && !isRequester(approval, actor);
}

// Saying no changes nothing, so any approver may, and the requester may withdraw their own request.
export function canReject(config: CoreConfig, approval: Approval, actor: Actor): boolean {
  return isApprover(config, actor) || isRequester(approval, actor);
}

export function isRequester(approval: Approval, actor: Actor): boolean {
  return userKey(actor) === userKey(approval.requestedBy);
}
