import { formatTime } from '../format-time.js';
import type { FlagChangedEvent, NeutralMessage, Tone } from '../types/index.js';
import { onOff } from './change-messages.js';

// Says what changed and who did it, which Flagsmith's own "Flag state updated" message leaves out.
export function flagChangedMessage(
  event: FlagChangedEvent,
  environmentName: string,
  dashboardUrl: string,
): NeutralMessage {
  const { before, after } = event;
  const switched = before.enabled !== after.enabled;
  const fields = [
    { label: 'Changed by', value: event.changedBy ?? 'Unknown' },
    { label: 'Change', value: `${onOff(before.enabled)} → ${onOff(after.enabled)}` },
  ];
  if (before.value !== after.value) {
    fields.push({
      label: 'Value',
      value: `${showValue(before.value)} → ${showValue(after.value)}`,
    });
  }
  fields.push({ label: 'Time', value: formatTime(event.at) });
  return {
    tone: toneFor(switched, after.enabled),
    title: switched
      ? `${event.flagName} turned ${onOff(after.enabled)} in ${environmentName}`
      : `${event.flagName} changed in ${environmentName}`,
    fields,
    buttons: [],
    link: { label: 'Open in Flagsmith', url: dashboardUrl },
  };
}

// Same colours as a change made from chat: on is good news, off usually means trouble.
function toneFor(switched: boolean, enabled: boolean): Tone {
  if (!switched) return 'info';
  return enabled ? 'success' : 'danger';
}

function showValue(value: string | null): string {
  return value === null || value === '' ? '(none)' : value;
}
