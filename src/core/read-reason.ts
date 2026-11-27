// Phones and Macs often turn typed quotes into curly ones, so all of these count as quotes.
const QUOTED = /^(?:"(.*)"|'(.*)'|“(.*)”|‘(.*)’)$/s;

// For off, everything after the flag and environment is the reason, as typed; quotes are optional.
export function readReason(rest: string, wordsBefore = 2): string {
  let remaining = rest.trim();
  for (let i = 0; i < wordsBefore; i++) remaining = remaining.replace(/^\S+\s*/, '');
  return stripQuotes(remaining.trim());
}

function stripQuotes(text: string): string {
  const match = QUOTED.exec(text);
  if (!match) return text;
  return (match.slice(1).find((group) => group !== undefined) ?? '').trim();
}
