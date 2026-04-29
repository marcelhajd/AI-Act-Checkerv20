import { randomUUID } from "node:crypto";
import db from "./index.js";

export const SCHEMA_VERSION = 1;

export interface SessionPayload {
  company_name: string;
  sector: string;
  company_size: string;
  geography: string;
  answers: { question_id: string; value: string }[];
  label?: string;
}

export interface CheckerSession {
  id: string;
  created_at: string;
  updated_at: string;
  label: string;
  payload: SessionPayload;
  schema_version: number;
}

interface SessionRow {
  id: string;
  created_at: string;
  updated_at: string;
  label: string;
  payload_json: string;
  schema_version: number;
}

function validatePayload(payload: unknown): asserts payload is SessionPayload {
  if (!payload || typeof payload !== "object") throw new Error("Payload must be an object");
  const p = payload as Record<string, unknown>;
  const required = ["company_name", "sector", "company_size", "geography", "answers"] as const;
  for (const field of required) {
    if (p[field] === undefined || p[field] === null)
      throw new Error(`Missing required field: ${field}`);
  }
  if (!Array.isArray(p.answers)) throw new Error("answers must be an array");
  for (const a of p.answers as unknown[]) {
    if (!a || typeof a !== "object") throw new Error("Each answer must be an object");
    const ans = a as Record<string, unknown>;
    if (typeof ans.question_id !== "string" || !ans.question_id)
      throw new Error("Each answer must have a string question_id");
    if (typeof ans.value !== "string") throw new Error("Each answer must have a string value");
  }
}

function rowToSession(row: SessionRow): CheckerSession {
  let payload: SessionPayload;
  try {
    payload = JSON.parse(row.payload_json) as SessionPayload;
  } catch {
    throw new Error(`Corrupted session payload for id=${row.id}`);
  }
  return {
    id: row.id,
    created_at: row.created_at,
    updated_at: row.updated_at,
    label: row.label,
    payload,
    schema_version: row.schema_version,
  };
}

export function saveSession(payload: unknown, existingId?: string): CheckerSession {
  validatePayload(payload);

  const now = new Date().toISOString();
  const label = (payload as SessionPayload).label ?? "";
  const payloadJson = JSON.stringify(payload);

  if (existingId) {
    const existing = db.prepare("SELECT id FROM checker_sessions WHERE id = ?").get(existingId);
    if (existing) {
      db.prepare(
        `UPDATE checker_sessions SET updated_at = ?, label = ?, payload_json = ?, schema_version = ?
         WHERE id = ?`
      ).run(now, label, payloadJson, SCHEMA_VERSION, existingId);
      return loadSession(existingId)!;
    }
  }

  const id = randomUUID();
  db.prepare(
    `INSERT INTO checker_sessions (id, created_at, updated_at, label, payload_json, schema_version)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(id, now, now, label, payloadJson, SCHEMA_VERSION);

  return loadSession(id)!;
}

export function loadSession(id: string): CheckerSession | null {
  const row = db.prepare("SELECT * FROM checker_sessions WHERE id = ?").get(id) as SessionRow | undefined;
  if (!row) return null;
  return rowToSession(row);
}

export function listSessions(limit = 20, offset = 0): CheckerSession[] {
  const rows = db.prepare(
    "SELECT * FROM checker_sessions ORDER BY updated_at DESC LIMIT ? OFFSET ?"
  ).all(limit, offset) as SessionRow[];
  return rows.map(rowToSession);
}

export function deleteSession(id: string): boolean {
  const result = db.prepare("DELETE FROM checker_sessions WHERE id = ?").run(id);
  return result.changes > 0;
}

export function sessionCount(): number {
  const row = db.prepare("SELECT count(*) as cnt FROM checker_sessions").get() as { cnt: number };
  return row.cnt;
}

export function pruneOldSessions(keepLatest = 100): number {
  const result = db.prepare(`
    DELETE FROM checker_sessions
    WHERE id NOT IN (
      SELECT id FROM checker_sessions ORDER BY updated_at DESC LIMIT ?
    )
  `).run(keepLatest);
  return result.changes;
}
