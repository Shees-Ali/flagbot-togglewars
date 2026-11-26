// A typed command split up, e.g. 'off checkout prod broke login' gives name off.
export type ParsedCommand = {
  name: string;
  words: string[];
  // Everything after the name as typed, so a reason keeps its own spacing and punctuation.
  rest: string;
};

export function parseCommand(text: string): ParsedCommand {
  const trimmed = text.trim();
  const [first = '', ...words] = trimmed.split(/\s+/).filter((word) => word !== '');
  return { name: first.toLowerCase(), words, rest: trimmed.slice(first.length).trim() };
}
