import type { ChangeResult } from '../apply-change.js';
import { formatTime } from '../format-time.js';
import { userKey } from '../permissions.js';
import type { Actor, Reply } from '../types/index.js';
import type { Target } from './resolve-target.js';
import { userErrorReply } from './user-error.js';

export const onOff = (enabled: boolean) => (enabled ? 'on' : 'off');

// Shows the move itself (on → off), so the channel sees what changed and not just that something did.
export function describeChange(result: ChangeResult): string {
  return `${onOff(result.before)} → ${onOff(result.after)}`;
}

// Gives the person their exact ID, so whoever runs Flagbot can add it without another round trip.
export function notOperatorReply(actor: Actor, action: 'on' | 'off'): Reply {
  return userErrorReply(
    `Only operators can turn flags ${action}`,
    `Your ID is ${userKey(actor)}. Ask whoever runs Flagbot to add it to FLAGBOT_OPERATORS.`,
  );
}

// Private and changes nothing, so a repeated command doesn't fill the channel or the audit log.
export function alreadySetReply(target: Target): Reply {
  return {
    visibility: 'private',
    replaceOriginal: false,
    message: {
      tone: 'info',
      title: `${target.flag.name} is already ${onOff(target.state.enabled)} in ${target.environment.name}`,
      text: 'Nothing changed.',
      fields: [],
      buttons: [],
    },
  };
}

// A non-production change needs no approval, but the channel still sees who made it.
export function turnedOnReply(
  target: Target,
  actor: Actor,
  result: ChangeResult,
  dashboardUrl: string,
): Reply {
  return {
    visibility: 'channel',
    replaceOriginal: false,
    message: {
      tone: 'success',
      title: `${target.flag.name} turned on in ${target.environment.name}`,
      fields: [
        { label: 'Turned on by', value: actor.displayName },
        { label: 'Change', value: describeChange(result) },
        { label: 'Time', value: formatTime(result.at) },
      ],
      buttons: [],
      link: { label: 'Open in Flagsmith', url: dashboardUrl },
    },
  };
}

// The kill switch result goes to the whole channel: who did it, why, and when.
export function turnedOffReply(
  target: Target,
  actor: Actor,
  reason: string,
  result: ChangeResult,
  dashboardUrl: string,
): Reply {
  return {
    visibility: 'channel',
    replaceOriginal: false,
    message: {
      tone: 'danger',
      title: `${target.flag.name} turned off in ${target.environment.name}`,
      fields: [
        { label: 'Turned off by', value: actor.displayName },
        { label: 'Reason', value: reason },
        { label: 'Change', value: describeChange(result) },
        { label: 'Time', value: formatTime(result.at) },
      ],
      buttons: [],
      link: { label: 'Open in Flagsmith', url: dashboardUrl },
    },
  };
}
