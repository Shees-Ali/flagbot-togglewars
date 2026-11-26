// One error type for every Flagsmith failure; messages are safe to show and never contain the API key.
export class FlagsmithError extends Error {
  readonly status: number | null;

  constructor(message: string, status: number | null = null) {
    super(message);
    this.name = 'FlagsmithError';
    this.status = status;
  }
}
