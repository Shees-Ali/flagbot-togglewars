import type { ChangeResult } from '../apply-change.js';
import { formatTime } from '../format-time.js';
import type { Actor, Approval, Reply } from '../types/index.js';
import { describeChange } from './change-messages.js';

// Posted in the channel where it was asked, so the team sees the request and who answers it.
export function approvalRequestReply(approval: Approval, environmentName: string): Reply {
  return {
    visibility: 'channel',
    replaceOriginal: false,
    message: {
      tone: 'warning',
      title: `Approval needed: turn ${approval.flagName} on in ${environmentName}`,
      text: `An approver other than ${approval.requestedBy.displayName} can approve. Or type \`approve ${approval.id}\`.`,
      fields: [
        { label: 'Requested by', value: approval.requestedBy.displayName },
        { label: 'Change', value: 'off → on' },
        { label: 'Expires', value: formatTime(approval.expiresAt) },
        { label: 'Request', value: approval.id },
      ],
      buttons: [
        {
          label: 'Approve',
          style: 'primary',
          action: { name: 'approve', approvalId: approval.id },
        },
        { label: 'Reject', style: 'danger', action: { name: 'reject', approvalId: approval.id } },
      ],
    },
  };
}

export type ApprovedDetails = {
  approval: Approval;
  environmentName: string;
  approver: Actor;
  // null when Flagsmith already had the flag on, so nothing was changed.
  result: ChangeResult | null;
  at: Date;
  fromButton: boolean;
  dashboardUrl: string;
};

// Replaces the request when clicked, so the channel keeps one message from ask to answer.
export function approvedReply(details: ApprovedDetails): Reply {
  const { approval, environmentName, approver, result, at, fromButton, dashboardUrl } = details;
  return {
    visibility: 'channel',
    replaceOriginal: fromButton,
    message: {
      tone: 'success',
      title: `${approval.flagName} turned on in ${environmentName}`,
      ...(result ? {} : { text: 'It was already on, so nothing changed.' }),
      fields: [
        { label: 'Requested by', value: approval.requestedBy.displayName },
        { label: 'Approved by', value: approver.displayName },
        ...(result ? [{ label: 'Change', value: describeChange(result) }] : []),
        { label: 'Time', value: formatTime(result ? result.at : at) },
      ],
      buttons: [],
      link: { label: 'Open in Flagsmith', url: dashboardUrl },
    },
  };
}

export function rejectedReply(
  approval: Approval,
  environmentName: string,
  rejectedBy: Actor,
  at: Date,
  fromButton: boolean,
): Reply {
  return {
    visibility: 'channel',
    replaceOriginal: fromButton,
    message: {
      tone: 'info',
      title: `Request to turn ${approval.flagName} on in ${environmentName} rejected`,
      text: 'Nothing changed.',
      fields: [
        { label: 'Requested by', value: approval.requestedBy.displayName },
        { label: 'Rejected by', value: rejectedBy.displayName },
        { label: 'Time', value: formatTime(at) },
      ],
      buttons: [],
    },
  };
}

// Expiry is checked on click, so the click that finds it expired is the one that closes it.
export function expiredReply(
  approval: Approval,
  environmentName: string,
  fromButton: boolean,
): Reply {
  return {
    visibility: 'channel',
    replaceOriginal: fromButton,
    message: {
      tone: 'warning',
      title: `Request to turn ${approval.flagName} on in ${environmentName} expired`,
      text: `Nothing changed. Ask again with \`on ${approval.flagName} ${environmentName}\`.`,
      fields: [
        { label: 'Requested by', value: approval.requestedBy.displayName },
        { label: 'Expired at', value: formatTime(approval.expiresAt) },
      ],
      buttons: [],
    },
  };
}

// Private, so a late or double click doesn't add noise to the channel.
export function alreadyResolvedReply(approval: Approval): Reply {
  const by = approval.resolvedBy ? ` by ${approval.resolvedBy.displayName}` : '';
  return {
    visibility: 'private',
    replaceOriginal: false,
    message: {
      tone: 'info',
      title: `This request was already ${approval.status}${by}`,
      text: 'Nothing changed.',
      fields: [],
      buttons: [],
    },
  };
}
