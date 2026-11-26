// Slack reads <, > and & as links and mentions, so a flag name like <!channel> would ping everyone.
export function escapeMrkdwn(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
