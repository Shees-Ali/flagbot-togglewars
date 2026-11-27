// One fixed time zone, so everyone in a channel reads the same time for a change.
export function formatTime(date: Date): string {
  return `${date.toISOString().slice(0, 16).replace('T', ' ')} UTC`;
}
