// Logs only the error, never the webhook body or secret; the stack is kept because it holds no secrets.
export function logFailure(where: string, error: unknown): void {
  const detail = error instanceof Error ? (error.stack ?? error.message) : String(error);
  console.error(`Flagsmith webhook ${where} failed: ${detail}`);
}
