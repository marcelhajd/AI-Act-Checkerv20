import { randomUUID } from "node:crypto";
import db from "./index.js";
import { listReadinessChecks } from "./readiness.js";

// ── Enums ─────────────────────────────────────────────────────────────────────

export type ActionItemStatus =
  | "open"
  | "in_progress"
  | "blocked"
  | "completed"
  | "cancelled";

export type ActionItemPriority = "critical" | "high" | "medium" | "low";

export type ActionItemSource = "manual" | "readiness_gap";

export const VALID_STATUSES: ActionItemStatus[] = [
  "open",
  "in_progress",
  "blocked",
  "completed",
  "cancelled",
];

export const VALID_PRIORITIES: ActionItemPriority[] = [
  "critical",
  "high",
  "medium",
  "low",
];

export const VALID_SOURCES: ActionItemSource[] = ["manual", "readiness_gap"];

// ── Interface ──────────────────────────────────────────────────────────────────

export interface ActionItem {
  id: string;
  ai_system_id: string;
  readiness_check_id: string | null;
  readiness_area: string | null;
  title: string;
  description: string;
  assignee: string;
  due_date: string | null;
  status: ActionItemStatus;
  priority: ActionItemPriority;
  source: ActionItemSource;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
}

interface ActionItemRow {
  id: string;
  ai_system_id: string;
  readiness_check_id: string | null;
  readiness_area: string | null;
  title: string;
  description: string;
  assignee: string;
  due_date: string | null;
  status: string;
  priority: string;
  source: string;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
}

export interface CreateActionItemInput {
  ai_system_id: string;
  readiness_check_id?: string | null;
  readiness_area?: string | null;
  title: string;
  description?: string;
  assignee?: string;
  due_date?: string | null;
  status?: ActionItemStatus;
  priority?: ActionItemPriority;
  source?: ActionItemSource;
}

export interface UpdateActionItemInput {
  title?: string;
  description?: string;
  assignee?: string;
  due_date?: string | null;
  status?: ActionItemStatus;
  priority?: ActionItemPriority;
}

// ── Validation ────────────────────────────────────────────────────────────────

function validateCreateInput(input: unknown): asserts input is CreateActionItemInput {
  if (!input || typeof input !== "object") throw new Error("Request body must be an object");
  const b = input as Record<string, unknown>;
  if (!b.ai_system_id || typeof b.ai_system_id !== "string")
    throw new Error("Missing required field: ai_system_id");
  if (!b.title || typeof b.title !== "string")
    throw new Error("Missing required field: title");
  if (b.status !== undefined && !VALID_STATUSES.includes(b.status as ActionItemStatus))
    throw new Error(`Invalid status. Must be one of: ${VALID_STATUSES.join(", ")}`);
  if (b.priority !== undefined && !VALID_PRIORITIES.includes(b.priority as ActionItemPriority))
    throw new Error(`Invalid priority. Must be one of: ${VALID_PRIORITIES.join(", ")}`);
  if (b.source !== undefined && !VALID_SOURCES.includes(b.source as ActionItemSource))
    throw new Error(`Invalid source. Must be one of: ${VALID_SOURCES.join(", ")}`);
}

function validateUpdateInput(input: unknown): asserts input is UpdateActionItemInput {
  if (!input || typeof input !== "object") throw new Error("Request body must be an object");
  const b = input as Record<string, unknown>;
  if (b.status !== undefined && !VALID_STATUSES.includes(b.status as ActionItemStatus))
    throw new Error(`Invalid status. Must be one of: ${VALID_STATUSES.join(", ")}`);
  if (b.priority !== undefined && !VALID_PRIORITIES.includes(b.priority as ActionItemPriority))
    throw new Error(`Invalid priority. Must be one of: ${VALID_PRIORITIES.join(", ")}`);
}

// ── Row mapper ────────────────────────────────────────────────────────────────

function rowToItem(row: ActionItemRow): ActionItem {
  return {
    id: row.id,
    ai_system_id: row.ai_system_id,
    readiness_check_id: row.readiness_check_id,
    readiness_area: row.readiness_area,
    title: row.title,
    description: row.description,
    assignee: row.assignee,
    due_date: row.due_date,
    status: row.status as ActionItemStatus,
    priority: row.priority as ActionItemPriority,
    source: row.source as ActionItemSource,
    created_at: row.created_at,
    updated_at: row.updated_at,
    completed_at: row.completed_at,
  };
}

// ── Repository ────────────────────────────────────────────────────────────────

export function createActionItem(input: unknown): ActionItem {
  validateCreateInput(input);
  const b = input as CreateActionItemInput;
  const now = new Date().toISOString();
  const id = randomUUID();

  db.prepare(`
    INSERT INTO action_items (
      id, ai_system_id, readiness_check_id, readiness_area,
      title, description, assignee, due_date, status, priority, source,
      created_at, updated_at, completed_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    b.ai_system_id,
    b.readiness_check_id ?? null,
    b.readiness_area ?? null,
    b.title,
    b.description ?? "",
    b.assignee ?? "",
    b.due_date ?? null,
    b.status ?? "open",
    b.priority ?? "medium",
    b.source ?? "manual",
    now,
    now,
    null,
  );

  return getActionItem(id)!;
}

export function getActionItem(id: string): ActionItem | null {
  const row = db
    .prepare("SELECT * FROM action_items WHERE id = ?")
    .get(id) as ActionItemRow | undefined;
  if (!row) return null;
  return rowToItem(row);
}

export function listActionItems(aiSystemId: string): ActionItem[] {
  const rows = db
    .prepare("SELECT * FROM action_items WHERE ai_system_id = ? ORDER BY created_at ASC")
    .all(aiSystemId) as ActionItemRow[];
  return rows.map(rowToItem);
}

export function updateActionItem(id: string, input: unknown): ActionItem | null {
  const existing = getActionItem(id);
  if (!existing) return null;

  validateUpdateInput(input);
  const b = input as UpdateActionItemInput;
  const now = new Date().toISOString();

  const updates: string[] = ["updated_at = ?"];
  const params: unknown[] = [now];

  if (b.title !== undefined) { updates.push("title = ?"); params.push(b.title); }
  if (b.description !== undefined) { updates.push("description = ?"); params.push(b.description); }
  if (b.assignee !== undefined) { updates.push("assignee = ?"); params.push(b.assignee); }
  if (b.due_date !== undefined) { updates.push("due_date = ?"); params.push(b.due_date ?? null); }
  if (b.priority !== undefined) { updates.push("priority = ?"); params.push(b.priority); }

  if (b.status !== undefined) {
    updates.push("status = ?");
    params.push(b.status);
    if (b.status === "completed") {
      updates.push("completed_at = ?");
      params.push(now);
    } else if (existing.status === "completed") {
      updates.push("completed_at = ?");
      params.push(null);
    }
  }

  params.push(id);
  db.prepare(`UPDATE action_items SET ${updates.join(", ")} WHERE id = ?`).run(...params);
  return getActionItem(id)!;
}

export function deleteActionItem(id: string): boolean {
  const result = db.prepare("DELETE FROM action_items WHERE id = ?").run(id);
  return result.changes > 0;
}

/**
 * Generate action items from readiness checks that have a gap or recommended action.
 * Idempotent: skips checks that already have a readiness_gap action item linked.
 */
export function generateFromReadiness(aiSystemId: string): ActionItem[] {
  const checks = listReadinessChecks(aiSystemId);
  const now = new Date().toISOString();
  const created: ActionItem[] = [];

  const insert = db.prepare(`
    INSERT INTO action_items (
      id, ai_system_id, readiness_check_id, readiness_area,
      title, description, assignee, due_date, status, priority, source,
      created_at, updated_at, completed_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  // Check which readiness_check_ids already have a gap action
  const existingRows = db.prepare(`
    SELECT readiness_check_id FROM action_items
    WHERE ai_system_id = ? AND source = 'readiness_gap' AND readiness_check_id IS NOT NULL
  `).all(aiSystemId) as { readiness_check_id: string }[];
  const existingCheckIds = new Set(existingRows.map((r) => r.readiness_check_id));

  const insertAll = db.transaction(() => {
    for (const check of checks) {
      // Skip completed, N/A, or already-generated checks
      if (check.maturity_level === "L5_DOCUMENTED_IMPLEMENTED") continue;
      if (check.maturity_level === "NA_NOT_APPLICABLE") continue;
      if (existingCheckIds.has(check.id)) continue;
      // Must have at least a gap_description or recommended_action to generate from
      if (!check.gap_description && !check.recommended_action) continue;

      const title =
        check.recommended_action.trim() ||
        `Address gap: ${check.requirement_area.replace(/_/g, " ").toLowerCase()}`;

      const id = randomUUID();
      insert.run(
        id,
        aiSystemId,
        check.id,
        check.requirement_area,
        title,
        check.gap_description,
        check.owner,
        check.target_date,
        "open",
        check.priority,
        "readiness_gap",
        now,
        now,
        null,
      );
      created.push(getActionItem(id)!);
    }
  });

  insertAll();
  return created;
}
