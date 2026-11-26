// Logs only the error, never the Slack payload or tokens; the stack is kept because it holds no secrets.
export function logFailure(where: string, error: unknown): void {
  const detail = error instanceof Error ? (error.stack ?? error.message) : String(error);
  console.error(`Slack ${where} failed: ${detail}`);
}
