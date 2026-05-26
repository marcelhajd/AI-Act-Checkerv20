import Database from "better-sqlite3";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { mkdirSync } from "node:fs";
import { logger } from "../lib/logger.js";

// DATA_DIR must resolve to <repo>/artifacts/data in both environments:
//   - esbuild bundle: __dirname = artifacts/api-server/dist  → ../../data
//   - tsx source:     __dirname = artifacts/api-server/src/db → ../../../data
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = __dirname.includes(`${path.sep}dist`)
  ? path.resolve(__dirname, "../../data")    // built bundle
  : path.resolve(__dirname, "../../../data"); // tsx / tests

mkdirSync(DATA_DIR, { recursive: true });

export const DB_PATH = path.join(DATA_DIR, "compliance.db");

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

  CREATE TABLE IF NOT EXISTS ai_systems (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    owner TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'planned',
    eu_nexus TEXT NOT NULL DEFAULT 'uncertain',
    role TEXT NOT NULL DEFAULT '',
    risk_tier TEXT NOT NULL DEFAULT '',
    legal_basis TEXT NOT NULL DEFAULT '',
    assessment_id TEXT DEFAULT NULL,
    obligations_assessed INTEGER NOT NULL DEFAULT 0,
    obligations_note TEXT NOT NULL DEFAULT '',
    next_review TEXT DEFAULT NULL,
    review_trigger TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_ai_systems_updated ON ai_systems(updated_at DESC);
  CREATE INDEX IF NOT EXISTS idx_ai_systems_status ON ai_systems(status);

  CREATE TABLE IF NOT EXISTS evidence_items (
    id TEXT PRIMARY KEY,
    ai_system_id TEXT NOT NULL REFERENCES ai_systems(id) ON DELETE CASCADE,
    control_id TEXT DEFAULT NULL,
    evidence_type TEXT NOT NULL DEFAULT 'other',
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    evidence_text TEXT DEFAULT NULL,
    evidence_url TEXT DEFAULT NULL,
    owner TEXT DEFAULT NULL,
    status TEXT NOT NULL DEFAULT 'missing',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_evidence_ai_system ON evidence_items(ai_system_id);
  CREATE INDEX IF NOT EXISTS idx_evidence_status ON evidence_items(status);

  CREATE TABLE IF NOT EXISTS readiness_checks (
    id TEXT PRIMARY KEY,
    ai_system_id TEXT NOT NULL REFERENCES ai_systems(id) ON DELETE CASCADE,
    requirement_area TEXT NOT NULL,
    maturity_level TEXT NOT NULL DEFAULT 'L1_NOT_DOCUMENTED_NOT_IMPLEMENTED',
    perceived_difficulty TEXT DEFAULT NULL,
    evidence_status TEXT NOT NULL DEFAULT 'none',
    gap_description TEXT NOT NULL DEFAULT '',
    recommended_action TEXT NOT NULL DEFAULT '',
    owner TEXT NOT NULL DEFAULT '',
    target_date TEXT DEFAULT NULL,
    priority TEXT NOT NULL DEFAULT 'medium',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(ai_system_id, requirement_area)
  );

  CREATE INDEX IF NOT EXISTS idx_readiness_ai_system ON readiness_checks(ai_system_id);

  CREATE TABLE IF NOT EXISTS action_items (
    id TEXT PRIMARY KEY,
    ai_system_id TEXT NOT NULL REFERENCES ai_systems(id) ON DELETE CASCADE,
    readiness_check_id TEXT REFERENCES readiness_checks(id) ON DELETE SET NULL,
    readiness_area TEXT DEFAULT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    assignee TEXT NOT NULL DEFAULT '',
    due_date TEXT DEFAULT NULL,
    status TEXT NOT NULL DEFAULT 'open',
    priority TEXT NOT NULL DEFAULT 'medium',
    source TEXT NOT NULL DEFAULT 'manual',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    completed_at TEXT DEFAULT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_action_items_ai_system ON action_items(ai_system_id);
  CREATE INDEX IF NOT EXISTS idx_action_items_readiness ON action_items(readiness_check_id);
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

// ai_systems index (idempotent)
try {
  db.exec(`CREATE INDEX IF NOT EXISTS idx_ai_systems_role ON ai_systems(role)`);
} catch { /* already exists */ }

// ── Startup log ──────────────────────────────────────────────────────────────
logger.info({ db_path: DB_PATH }, "SQLite database opened");

// ── DB status helper ─────────────────────────────────────────────────────────
export interface DbStatusCounts {
  assessments: number;
  answers: number;
  results: number;
  gaps: number;
  user_answers: number;
  checker_sessions: number;
  evidence_items: number;
  readiness_checks: number;
  action_items: number;
}

export function getDbStatusCounts(): DbStatusCounts {
  const count = (table: string): number => {
    try {
      const row = db.prepare(`SELECT COUNT(*) as n FROM ${table}`).get() as { n: number };
      return row.n;
    } catch {
      return 0;
    }
  };
  return {
    assessments: count("assessments"),
    answers: count("answers"),
    results: count("results"),
    gaps: count("gaps"),
    user_answers: count("user_answers"),
    checker_sessions: count("checker_sessions"),
    evidence_items: count("evidence_items"),
    readiness_checks: count("readiness_checks"),
    action_items: count("action_items"),
  };
}

export default db;
