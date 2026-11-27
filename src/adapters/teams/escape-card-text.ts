// Teams reads <flag> in card text as an HTML tag and hides it, so angle brackets are sent as entities.
export function escapeCardText(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
