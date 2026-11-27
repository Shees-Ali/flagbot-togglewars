// Runs on every start; IF NOT EXISTS makes it safe to repeat. Dates are ISO strings, people are JSON.
export const SCHEMA = `
CREATE TABLE IF NOT EXISTS approvals (
  id TEXT PRIMARY KEY,
  flag_id INTEGER NOT NULL,
  flag_name TEXT NOT NULL,
  environment_key TEXT NOT NULL,
  requested_by TEXT NOT NULL,
  place TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  resolved_by TEXT,
  resolved_at TEXT
);

CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT NOT NULL,
  actor TEXT NOT NULL,
  approver TEXT,
  action TEXT NOT NULL,
  flag_name TEXT NOT NULL,
  environment_key TEXT NOT NULL,
  before INTEGER NOT NULL,
  after INTEGER NOT NULL,
  reason TEXT
);

CREATE TABLE IF NOT EXISTS subscriptions (
  flag_name TEXT NOT NULL,
  environment_key TEXT NOT NULL,
  platform TEXT NOT NULL,
  conversation_id TEXT NOT NULL,
  thread_id TEXT NOT NULL,
  UNIQUE (flag_name, environment_key, platform, conversation_id, thread_id)
);
`;
