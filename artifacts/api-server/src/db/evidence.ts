import { randomUUID } from "node:crypto";
import db from "./index.js";

export type EvidenceStatus =
  | "missing"
  | "planned"
  | "collected"
  | "reviewed"
  | "accepted"
  | "not_applicable";

export type EvidenceType =
  | "system_description"
  | "provider_documentation"
  | "instructions_for_use"
  | "marketing_or_sales_material"
  | "terms_of_service"
  | "vendor_contract"
  | "human_oversight_process"
  | "data_governance_note"
  | "risk_management_note"
  | "technical_documentation"
  | "logging_or_records"
  | "post_market_monitoring"
  | "incident_management"
  | "other";

export interface EvidenceItem {
  id: string;
  ai_system_id: string;
  control_id: string | null;
  evidence_type: EvidenceType;
  title: string;
  description: string;
  evidence_text: string | null;
  evidence_url: string | null;
  owner: string | null;
  status: EvidenceStatus;
  created_at: string;
  updated_at: string;
}

interface EvidenceRow {
  id: string;
  ai_system_id: string;
  control_id: string | null;
  evidence_type: string;
  title: string;
  description: string;
  evidence_text: string | null;
  evidence_url: string | null;
  owner: string | null;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface CreateEvidenceInput {
  ai_system_id: string;
  control_id?: string | null;
  evidence_type: EvidenceType;
  title: string;
  description?: string;
  evidence_text?: string | null;
  evidence_url?: string | null;
  owner?: string | null;
  status?: EvidenceStatus;
}

export interface UpdateEvidenceInput {
  control_id?: string | null;
  evidence_type?: EvidenceType;
  title?: string;
  description?: string;
  evidence_text?: string | null;
  evidence_url?: string | null;
  owner?: string | null;
  status?: EvidenceStatus;
}

export const VALID_STATUSES: EvidenceStatus[] = [
  "missing",
  "planned",
  "collected",
  "reviewed",
  "accepted",
  "not_applicable",
];

export const VALID_TYPES: EvidenceType[] = [
  "system_description",
  "provider_documentation",
  "instructions_for_use",
  "marketing_or_sales_material",
  "terms_of_service",
  "vendor_contract",
  "human_oversight_process",
  "data_governance_note",
  "risk_management_note",
  "technical_documentation",
  "logging_or_records",
  "post_market_monitoring",
  "incident_management",
  "other",
];

function validateCreateInput(input: unknown): asserts input is CreateEvidenceInput {
  if (!input || typeof input !== "object") throw new Error("Request body must be an object");
  const body = input as Record<string, unknown>;
  if (!body.ai_system_id || typeof body.ai_system_id !== "string")
    throw new Error("Missing required field: ai_system_id");
  if (!body.evidence_type || !VALID_TYPES.includes(body.evidence_type as EvidenceType))
    throw new Error(`Invalid evidence_type. Must be one of: ${VALID_TYPES.join(", ")}`);
  if (!body.title || typeof body.title !== "string" || !body.title.trim())
    throw new Error("Missing required field: title");
  if (body.status !== undefined && !VALID_STATUSES.includes(body.status as EvidenceStatus))
    throw new Error(`Invalid status. Must be one of: ${VALID_STATUSES.join(", ")}`);
}

function validateUpdateInput(input: unknown): asserts input is UpdateEvidenceInput {
  if (!input || typeof input !== "object") throw new Error("Request body must be an object");
  const body = input as Record<string, unknown>;
  if (body.evidence_type !== undefined && !VALID_TYPES.includes(body.evidence_type as EvidenceType))
    throw new Error(`Invalid evidence_type. Must be one of: ${VALID_TYPES.join(", ")}`);
  if (body.status !== undefined && !VALID_STATUSES.includes(body.status as EvidenceStatus))
    throw new Error(`Invalid status. Must be one of: ${VALID_STATUSES.join(", ")}`);
}

function rowToItem(row: EvidenceRow): EvidenceItem {
  return {
    id: row.id,
    ai_system_id: row.ai_system_id,
    control_id: row.control_id,
    evidence_type: row.evidence_type as EvidenceType,
    title: row.title,
    description: row.description,
    evidence_text: row.evidence_text,
    evidence_url: row.evidence_url,
    owner: row.owner,
    status: row.status as EvidenceStatus,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export function createEvidence(input: unknown): EvidenceItem {
  validateCreateInput(input);
  const body = input as CreateEvidenceInput;
  const id = randomUUID();
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO evidence_items (
      id, ai_system_id, control_id, evidence_type, title, description,
      evidence_text, evidence_url, owner, status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    body.ai_system_id,
    body.control_id ?? null,
    body.evidence_type,
    body.title.trim(),
    body.description?.trim() ?? "",
    body.evidence_text ?? null,
    body.evidence_url ?? null,
    body.owner?.trim() ?? null,
    body.status ?? "missing",
    now,
    now,
  );

  return getEvidence(id)!;
}

export function getEvidence(id: string): EvidenceItem | null {
  const row = db.prepare("SELECT * FROM evidence_items WHERE id = ?").get(id) as EvidenceRow | undefined;
  if (!row) return null;
  return rowToItem(row);
}

export function listEvidence(aiSystemId: string): EvidenceItem[] {
  const rows = db
    .prepare("SELECT * FROM evidence_items WHERE ai_system_id = ? ORDER BY created_at ASC")
    .all(aiSystemId) as EvidenceRow[];
  return rows.map(rowToItem);
}

export function updateEvidence(id: string, input: unknown): EvidenceItem | null {
  const existing = getEvidence(id);
  if (!existing) return null;

  validateUpdateInput(input);
  const body = input as UpdateEvidenceInput;
  const now = new Date().toISOString();

  const updates: string[] = ["updated_at = ?"];
  const params: unknown[] = [now];

  if (body.control_id !== undefined) { updates.push("control_id = ?"); params.push(body.control_id ?? null); }
  if (body.evidence_type !== undefined) { updates.push("evidence_type = ?"); params.push(body.evidence_type); }
  if (body.title !== undefined) { updates.push("title = ?"); params.push(body.title.trim()); }
  if (body.description !== undefined) { updates.push("description = ?"); params.push(body.description.trim()); }
  if (body.evidence_text !== undefined) { updates.push("evidence_text = ?"); params.push(body.evidence_text ?? null); }
  if (body.evidence_url !== undefined) { updates.push("evidence_url = ?"); params.push(body.evidence_url ?? null); }
  if (body.owner !== undefined) { updates.push("owner = ?"); params.push(body.owner?.trim() ?? null); }
  if (body.status !== undefined) { updates.push("status = ?"); params.push(body.status); }

  params.push(id);
  db.prepare(`UPDATE evidence_items SET ${updates.join(", ")} WHERE id = ?`).run(...params);

  return getEvidence(id)!;
}

export function deleteEvidence(id: string): boolean {
  const result = db.prepare("DELETE FROM evidence_items WHERE id = ?").run(id);
  return result.changes > 0;
}
