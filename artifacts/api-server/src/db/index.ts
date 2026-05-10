import Database from "better-sqlite3";
import path from "node:path";
import { mkdirSync } from "node:fs";

// Resolve DATA_DIR relative to process.cwd() (workspace root) so the path is
// identical whether the server runs from the built dist/ bundle or via tsx in tests.
const DATA_DIR = path.resolve(process.cwd(), "artifacts/data");

mkdirSync(DATA_DIR, { recursive: true });

const DB_PATH = path.join(DATA_DIR, "compliance.db");

const db = new Database(DB_PATH);

db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

// Checkpoint WAL into main database every 100 pages
db.pragma("wal_autocheckpoint = 100");

// Ensure data is fully written to disk before confirming writes
db.pragma("synchronous = NORMAL");

// Keep database connection alive and prevent locking issues
db.pragma("busy_timeout = 5000");

// Periodic WAL checkpoint every 5 minutes to prevent data loss on force kill
// .unref() so the timer does not keep the process alive when all other work is done
const checkpointTimer = setInterval(() => {
  try {
    db.pragma("wal_checkpoint(PASSIVE)");
  } catch {
    // Silently ignore — checkpoint will retry next interval
  }
}, 5 * 60 * 1000);
checkpointTimer.unref();

// Checkpoint on process exit signals
function checkpointAndClose() {
  try {
    db.pragma("wal_checkpoint(TRUNCATE)");
    db.close();
  } catch {
    // Ignore errors during shutdown
  }
}

process.on("SIGTERM", checkpointAndClose);
process.on("SIGINT", checkpointAndClose);
process.on("beforeExit", checkpointAndClose);

db.exec(`
  CREATE TABLE IF NOT EXISTS assessments (
    id TEXT PRIMARY KEY,
    company_name TEXT NOT NULL DEFAULT '',
    sector TEXT NOT NULL DEFAULT '',
    company_size TEXT NOT NULL DEFAULT '',
    geography TEXT NOT NULL DEFAULT '',
    role_hint TEXT DEFAULT NULL,
    use_case_summary TEXT DEFAULT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS answers (
    id TEXT PRIMARY KEY,
    assessment_id TEXT NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
    question_id TEXT NOT NULL,
    value TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS results (
    id TEXT PRIMARY KEY,
    assessment_id TEXT NOT NULL UNIQUE REFERENCES assessments(id) ON DELETE CASCADE,
    role TEXT NOT NULL,
    risk_category TEXT NOT NULL,
    confidence INTEGER NOT NULL DEFAULT 0,
    explanation_json TEXT NOT NULL DEFAULT '{}',
    readiness_implementation INTEGER NOT NULL DEFAULT 0,
    readiness_evidence INTEGER NOT NULL DEFAULT 0,
    readiness_ownership INTEGER NOT NULL DEFAULT 0,
    saved_at TEXT DEFAULT '',
    updated_at TEXT DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS gaps (
    id TEXT PRIMARY KEY,
    assessment_id TEXT NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
    control_id TEXT NOT NULL,
    title TEXT NOT NULL,
    priority TEXT NOT NULL,
    legal_basis_stub TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'not_started',
    evidence_available INTEGER NOT NULL DEFAULT 0,
    owner_assigned INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(assessment_id, control_id)
  );

  CREATE TABLE IF NOT EXISTS checker_sessions (
    id TEXT PRIMARY KEY,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    label TEXT NOT NULL DEFAULT '',
    payload_json TEXT NOT NULL,
    schema_version INTEGER NOT NULL DEFAULT 1
  );

  CREATE INDEX IF NOT EXISTS idx_checker_sessions_updated ON checker_sessions(updated_at DESC);

  CREATE TABLE IF NOT EXISTS user_answers (
    id TEXT PRIMARY KEY,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    answers_json TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_user_answers_updated ON user_answers(updated_at DESC);
`);

// ── Post-schema migrations (idempotent via try/catch) ────────────────────────
// SQLite ALTER TABLE requires a constant default (not a function call).

// results table additions
const resultsMigrations = [
  `ALTER TABLE results ADD COLUMN saved_at TEXT DEFAULT ''`,
  `ALTER TABLE results ADD COLUMN updated_at TEXT DEFAULT ''`,
  `ALTER TABLE results ADD COLUMN triggered_rules_json TEXT NOT NULL DEFAULT '[]'`,
  `ALTER TABLE results ADD COLUMN applicable_controls_json TEXT NOT NULL DEFAULT '[]'`,
  `ALTER TABLE results ADD COLUMN explanation_summary TEXT NOT NULL DEFAULT ''`,
];
for (const sql of resultsMigrations) {
  try { db.exec(sql); } catch { /* column already exists */ }
}

// gaps table additions
const gapsMigrations = [
  `ALTER TABLE gaps ADD COLUMN evidence_available INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE gaps ADD COLUMN owner_assigned INTEGER NOT NULL DEFAULT 0`,
];
for (const sql of gapsMigrations) {
  try { db.exec(sql); } catch { /* column already exists */ }
}

// assessments table additions
const assessmentsMigrations = [
  `ALTER TABLE assessments ADD COLUMN email TEXT DEFAULT NULL`,
];
for (const sql of assessmentsMigrations) {
  try { db.exec(sql); } catch { /* column already exists */ }
}

// assessments index
try {
  db.exec(`CREATE INDEX IF NOT EXISTS idx_assessments_created ON assessments(created_at DESC)`);
} catch { /* already exists */ }

export default db;
