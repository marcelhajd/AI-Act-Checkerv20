import db from "./index.js";

export interface UserAnswersRow {
  id: string;
  created_at: string;
  updated_at: string;
  answers_json: string;
}

export interface UserAnswersRecord {
  id: string;
  created_at: string;
  updated_at: string;
  answers: unknown;
}

function rowToRecord(row: UserAnswersRow): UserAnswersRecord {
  let answers: unknown;
  try {
    answers = JSON.parse(row.answers_json);
  } catch {
    throw new Error(`Corrupted answers_json for id=${row.id}`);
  }
  return { id: row.id, created_at: row.created_at, updated_at: row.updated_at, answers };
}

export function saveAnswers(id: string, answers: unknown): UserAnswersRecord {
  if (!id || typeof id !== "string") throw new Error("id must be a non-empty string");
  const now = new Date().toISOString();
  const json = JSON.stringify(answers);

  const existing = db.prepare("SELECT id FROM user_answers WHERE id = ?").get(id);
  if (existing) {
    db
      .prepare("UPDATE user_answers SET updated_at = ?, answers_json = ? WHERE id = ?")
      .run(now, json, id);
  } else {
    db
      .prepare(
        "INSERT INTO user_answers (id, created_at, updated_at, answers_json) VALUES (?, ?, ?, ?)"
      )
      .run(id, now, now, json);
  }

  return loadAnswers(id)!;
}

export function loadAnswers(id: string): UserAnswersRecord | null {
  const row = db
    .prepare("SELECT * FROM user_answers WHERE id = ?")
    .get(id) as UserAnswersRow | undefined;
  if (!row) return null;
  return rowToRecord(row);
}

export function listAnswers(): UserAnswersRecord[] {
  const rows = db
    .prepare("SELECT * FROM user_answers ORDER BY updated_at DESC")
    .all() as UserAnswersRow[];
  return rows.map(rowToRecord);
}

export function deleteAnswers(id: string): boolean {
  const result = db.prepare("DELETE FROM user_answers WHERE id = ?").run(id);
  return result.changes > 0;
}
