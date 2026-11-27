import { formatTime } from '../format-time.js';
import type { Approval, Reply } from '../types/index.js';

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
