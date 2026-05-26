// TODO (security): These functions are currently unprotected. Before exposing to
// multi-tenant use, add authentication/authorisation middleware to all /ai-systems
// routes. No auth mechanism exists in this project yet.

import { randomUUID } from "node:crypto";
import db from "./index.js";

export type AISystemStatus = "planned" | "in_development" | "pilot" | "in_production" | "deprecated";
export type EUNexus = "yes" | "no" | "uncertain";

export interface AISystem {
  id: string;
  name: string;
  owner: string;
  description: string;
  status: AISystemStatus;
  eu_nexus: EUNexus;
  role: string;
  risk_tier: string;
  legal_basis: string;
  assessment_id: string | null;
  obligations_assessed: boolean;
  obligations_note: string;
  next_review: string | null;
  review_trigger: string;
  created_at: string;
  updated_at: string;
}

interface AISystemRow {
  id: string;
  name: string;
  owner: string;
  description: string;
  status: string;
  eu_nexus: string;
  role: string;
  risk_tier: string;
  legal_basis: string;
  assessment_id: string | null;
  obligations_assessed: number;
  obligations_note: string;
  next_review: string | null;
  review_trigger: string;
  created_at: string;
  updated_at: string;
}

export interface CreateAISystemInput {
  name: string;
  owner?: string;
  description?: string;
  status?: AISystemStatus;
  eu_nexus?: EUNexus;
  role?: string;
  risk_tier?: string;
  legal_basis?: string;
  assessment_id?: string | null;
  obligations_assessed?: boolean;
  obligations_note?: string;
  next_review?: string | null;
  review_trigger?: string;
}

export interface UpdateAISystemInput {
  name?: string;
  owner?: string;
  description?: string;
  status?: AISystemStatus;
  eu_nexus?: EUNexus;
  role?: string;
  risk_tier?: string;
  legal_basis?: string;
  assessment_id?: string | null;
  obligations_assessed?: boolean;
  obligations_note?: string;
  next_review?: string | null;
  review_trigger?: string;
}

const VALID_STATUSES: AISystemStatus[] = ["planned", "in_development", "pilot", "in_production", "deprecated"];
const VALID_NEXUS: EUNexus[] = ["yes", "no", "uncertain"];

function validateCreateInput(input: unknown): asserts input is CreateAISystemInput {
  if (!input || typeof input !== "object") throw new Error("Request body must be an object");
  const body = input as Record<string, unknown>;
  if (!body.name || typeof body.name !== "string" || !body.name.trim())
    throw new Error("Missing required field: name");
  if (body.status !== undefined && !VALID_STATUSES.includes(body.status as AISystemStatus))
    throw new Error(`Invalid status. Must be one of: ${VALID_STATUSES.join(", ")}`);
  if (body.eu_nexus !== undefined && !VALID_NEXUS.includes(body.eu_nexus as EUNexus))
    throw new Error(`Invalid eu_nexus. Must be one of: ${VALID_NEXUS.join(", ")}`);
}

function validateUpdateInput(input: unknown): asserts input is UpdateAISystemInput {
  if (!input || typeof input !== "object") throw new Error("Request body must be an object");
  const body = input as Record<string, unknown>;
  if (body.status !== undefined && !VALID_STATUSES.includes(body.status as AISystemStatus))
    throw new Error(`Invalid status. Must be one of: ${VALID_STATUSES.join(", ")}`);
  if (body.eu_nexus !== undefined && !VALID_NEXUS.includes(body.eu_nexus as EUNexus))
    throw new Error(`Invalid eu_nexus. Must be one of: ${VALID_NEXUS.join(", ")}`);
}

function rowToSystem(row: AISystemRow): AISystem {
  return {
    id: row.id,
    name: row.name,
    owner: row.owner,
    description: row.description,
    status: row.status as AISystemStatus,
    eu_nexus: row.eu_nexus as EUNexus,
    role: row.role,
    risk_tier: row.risk_tier,
    legal_basis: row.legal_basis,
    assessment_id: row.assessment_id,
    obligations_assessed: row.obligations_assessed === 1,
    obligations_note: row.obligations_note,
    next_review: row.next_review,
    review_trigger: row.review_trigger,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export function createAISystem(input: unknown): AISystem {
  validateCreateInput(input);
  const body = input as CreateAISystemInput;
  const id = randomUUID();
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO ai_systems (
      id, name, owner, description, status, eu_nexus,
      role, risk_tier, legal_basis, assessment_id,
      obligations_assessed, obligations_note, next_review, review_trigger,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    body.name.trim(),
    body.owner?.trim() ?? "",
    body.description?.trim() ?? "",
    body.status ?? "planned",
    body.eu_nexus ?? "uncertain",
    body.role?.trim() ?? "",
    body.risk_tier?.trim() ?? "",
    body.legal_basis?.trim() ?? "",
    body.assessment_id ?? null,
    body.obligations_assessed ? 1 : 0,
    body.obligations_note?.trim() ?? "",
    body.next_review ?? null,
    body.review_trigger?.trim() ?? "",
    now,
    now,
  );

  return getAISystem(id)!;
}

export function getAISystem(id: string): AISystem | null {
  const row = db.prepare("SELECT * FROM ai_systems WHERE id = ?").get(id) as AISystemRow | undefined;
  if (!row) return null;
  return rowToSystem(row);
}

export interface ListAISystemsOptions {
  status?: string;
  role?: string;
  risk_tier?: string;
  limit?: number;
  offset?: number;
}

export function listAISystems(opts: ListAISystemsOptions = {}): { total: number; systems: AISystem[] } {
  const { status, role, risk_tier, limit = 50, offset = 0 } = opts;
  const safeLimit = Math.min(limit, 200);

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (status) { conditions.push("status = ?"); params.push(status); }
  if (role) { conditions.push("role = ?"); params.push(role); }
  if (risk_tier) { conditions.push("risk_tier = ?"); params.push(risk_tier); }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const countRow = db.prepare(`SELECT COUNT(*) as n FROM ai_systems ${where}`).get(...params) as { n: number };
  const rows = db.prepare(
    `SELECT * FROM ai_systems ${where} ORDER BY updated_at DESC LIMIT ? OFFSET ?`
  ).all(...params, safeLimit, offset) as AISystemRow[];

  return { total: countRow.n, systems: rows.map(rowToSystem) };
}

export function updateAISystem(id: string, input: unknown): AISystem | null {
  const existing = getAISystem(id);
  if (!existing) return null;

  validateUpdateInput(input);
  const body = input as UpdateAISystemInput;
  const now = new Date().toISOString();

  const updates: string[] = ["updated_at = ?"];
  const params: unknown[] = [now];

  if (body.name !== undefined) { updates.push("name = ?"); params.push(body.name.trim()); }
  if (body.owner !== undefined) { updates.push("owner = ?"); params.push(body.owner.trim()); }
  if (body.description !== undefined) { updates.push("description = ?"); params.push(body.description.trim()); }
  if (body.status !== undefined) { updates.push("status = ?"); params.push(body.status); }
  if (body.eu_nexus !== undefined) { updates.push("eu_nexus = ?"); params.push(body.eu_nexus); }
  if (body.role !== undefined) { updates.push("role = ?"); params.push(body.role.trim()); }
  if (body.risk_tier !== undefined) { updates.push("risk_tier = ?"); params.push(body.risk_tier.trim()); }
  if (body.legal_basis !== undefined) { updates.push("legal_basis = ?"); params.push(body.legal_basis.trim()); }
  if (body.assessment_id !== undefined) { updates.push("assessment_id = ?"); params.push(body.assessment_id ?? null); }
  if (body.obligations_assessed !== undefined) { updates.push("obligations_assessed = ?"); params.push(body.obligations_assessed ? 1 : 0); }
  if (body.obligations_note !== undefined) { updates.push("obligations_note = ?"); params.push(body.obligations_note.trim()); }
  if (body.next_review !== undefined) { updates.push("next_review = ?"); params.push(body.next_review ?? null); }
  if (body.review_trigger !== undefined) { updates.push("review_trigger = ?"); params.push(body.review_trigger.trim()); }

  params.push(id);
  db.prepare(`UPDATE ai_systems SET ${updates.join(", ")} WHERE id = ?`).run(...params);

  return getAISystem(id)!;
}

export function deleteAISystem(id: string): boolean {
  const result = db.prepare("DELETE FROM ai_systems WHERE id = ?").run(id);
  return result.changes > 0;
}

export function aiSystemCount(): number {
  const row = db.prepare("SELECT COUNT(*) as n FROM ai_systems").get() as { n: number };
  return row.n;
}
