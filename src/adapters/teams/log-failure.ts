// Logs only the error, never the Teams activity or credentials; the stack is kept because it holds no secrets.
export function logFailure(where: string, error: unknown): void {
  const detail = error instanceof Error ? (error.stack ?? error.message) : String(error);
  console.error(`Teams ${where} failed: ${detail}`);
}
