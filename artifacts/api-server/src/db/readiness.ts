import { randomUUID } from "node:crypto";
import db from "./index.js";

// ── Enums ─────────────────────────────────────────────────────────────────────

export type MaturityLevel =
  | "L1_NOT_DOCUMENTED_NOT_IMPLEMENTED"
  | "L2_DOCUMENTATION_IN_PROGRESS"
  | "L3_DOCUMENTED_NOT_IMPLEMENTED"
  | "L4_DOCUMENTED_IMPLEMENTATION_IN_PROGRESS"
  | "L5_DOCUMENTED_IMPLEMENTED"
  | "L6_IMPLEMENTED_NOT_DOCUMENTED"
  | "NA_NOT_APPLICABLE";

export type PerceivedDifficulty = "high" | "medium" | "low";

export type EvidenceStatus = "none" | "partial" | "sufficient" | "not_applicable";

export type Priority = "critical" | "high" | "medium" | "low";

export type RequirementArea =
  | "QUALITY_MANAGEMENT_SYSTEM"
  | "RISK_MANAGEMENT_SYSTEM"
  | "DATA_AND_DATA_GOVERNANCE"
  | "HUMAN_OVERSIGHT"
  | "TRANSPARENCY"
  | "ACCURACY"
  | "ROBUSTNESS"
  | "CYBERSECURITY"
  | "RECORDS_LOGGING"
  | "TECHNICAL_DOCUMENTATION"
  | "POST_MARKET_MONITORING"
  | "SERIOUS_INCIDENT_MANAGEMENT";

// ── Constants ──────────────────────────────────────────────────────────────────

export const REQUIREMENT_AREAS: RequirementArea[] = [
  "QUALITY_MANAGEMENT_SYSTEM",
  "RISK_MANAGEMENT_SYSTEM",
  "DATA_AND_DATA_GOVERNANCE",
  "HUMAN_OVERSIGHT",
  "TRANSPARENCY",
  "ACCURACY",
  "ROBUSTNESS",
  "CYBERSECURITY",
  "RECORDS_LOGGING",
  "TECHNICAL_DOCUMENTATION",
  "POST_MARKET_MONITORING",
  "SERIOUS_INCIDENT_MANAGEMENT",
];

export const VALID_MATURITY_LEVELS: MaturityLevel[] = [
  "L1_NOT_DOCUMENTED_NOT_IMPLEMENTED",
  "L2_DOCUMENTATION_IN_PROGRESS",
  "L3_DOCUMENTED_NOT_IMPLEMENTED",
  "L4_DOCUMENTED_IMPLEMENTATION_IN_PROGRESS",
  "L5_DOCUMENTED_IMPLEMENTED",
  "L6_IMPLEMENTED_NOT_DOCUMENTED",
  "NA_NOT_APPLICABLE",
];

export const VALID_DIFFICULTIES: PerceivedDifficulty[] = ["high", "medium", "low"];

export const VALID_EVIDENCE_STATUSES: EvidenceStatus[] = [
  "none",
  "partial",
  "sufficient",
  "not_applicable",
];

export const VALID_PRIORITIES: Priority[] = ["critical", "high", "medium", "low"];

// ── Interface ──────────────────────────────────────────────────────────────────

export interface ReadinessCheck {
  id: string;
  ai_system_id: string;
  requirement_area: RequirementArea;
  maturity_level: MaturityLevel;
  perceived_difficulty: PerceivedDifficulty | null;
  evidence_status: EvidenceStatus;
  gap_description: string;
  recommended_action: string;
  owner: string;
  target_date: string | null;
  priority: Priority;
  created_at: string;
  updated_at: string;
}

interface ReadinessRow {
  id: string;
  ai_system_id: string;
  requirement_area: string;
  maturity_level: string;
  perceived_difficulty: string | null;
  evidence_status: string;
  gap_description: string;
  recommended_action: string;
  owner: string;
  target_date: string | null;
  priority: string;
  created_at: string;
  updated_at: string;
}

export interface UpdateReadinessInput {
  maturity_level?: MaturityLevel;
  perceived_difficulty?: PerceivedDifficulty | null;
  evidence_status?: EvidenceStatus;
  gap_description?: string;
  recommended_action?: string;
  owner?: string;
  target_date?: string | null;
  priority?: Priority;
}

// ── Validation ────────────────────────────────────────────────────────────────

function validateUpdateInput(input: unknown): asserts input is UpdateReadinessInput {
  if (!input || typeof input !== "object") throw new Error("Request body must be an object");
  const body = input as Record<string, unknown>;
  if (body.maturity_level !== undefined && !VALID_MATURITY_LEVELS.includes(body.maturity_level as MaturityLevel))
    throw new Error(`Invalid maturity_level. Must be one of: ${VALID_MATURITY_LEVELS.join(", ")}`);
  if (body.perceived_difficulty !== undefined && body.perceived_difficulty !== null &&
    !VALID_DIFFICULTIES.includes(body.perceived_difficulty as PerceivedDifficulty))
    throw new Error(`Invalid perceived_difficulty. Must be one of: ${VALID_DIFFICULTIES.join(", ")}`);
  if (body.evidence_status !== undefined && !VALID_EVIDENCE_STATUSES.includes(body.evidence_status as EvidenceStatus))
    throw new Error(`Invalid evidence_status. Must be one of: ${VALID_EVIDENCE_STATUSES.join(", ")}`);
  if (body.priority !== undefined && !VALID_PRIORITIES.includes(body.priority as Priority))
    throw new Error(`Invalid priority. Must be one of: ${VALID_PRIORITIES.join(", ")}`);
}

// ── Row mapper ────────────────────────────────────────────────────────────────

function rowToCheck(row: ReadinessRow): ReadinessCheck {
  return {
    id: row.id,
    ai_system_id: row.ai_system_id,
    requirement_area: row.requirement_area as RequirementArea,
    maturity_level: row.maturity_level as MaturityLevel,
    perceived_difficulty: row.perceived_difficulty as PerceivedDifficulty | null,
    evidence_status: row.evidence_status as EvidenceStatus,
    gap_description: row.gap_description,
    recommended_action: row.recommended_action,
    owner: row.owner,
    target_date: row.target_date,
    priority: row.priority as Priority,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

// ── Batch score query (Phase 5b) ──────────────────────────────────────────────

export interface ReadinessScoreSummary {
  ai_system_id: string;
  readiness_score: number | null;
  readiness_missing_count: number;
  readiness_high_gap_count: number;
  readiness_critical_gap_count: number;
}

/**
 * Returns readiness score summary for each AI system ID that has readiness checks.
 * Systems with no checks are not included in the returned map.
 */
export function batchReadinessScores(systemIds: string[]): Map<string, ReadinessScoreSummary> {
  const result = new Map<string, ReadinessScoreSummary>();
  if (systemIds.length === 0) return result;

  const placeholders = systemIds.map(() => "?").join(",");
  type Row = {
    ai_system_id: string;
    total_non_na: number;
    score_sum: number;
    missing_count: number;
    high_gap_count: number;
    critical_gap_count: number;
  };
  const rows = db.prepare(`
    SELECT
      ai_system_id,
      COUNT(CASE WHEN maturity_level != 'NA_NOT_APPLICABLE' THEN 1 END) AS total_non_na,
      COALESCE(SUM(CASE
        WHEN maturity_level = 'L5_DOCUMENTED_IMPLEMENTED'               THEN 100
        WHEN maturity_level = 'L4_DOCUMENTED_IMPLEMENTATION_IN_PROGRESS' THEN 75
        WHEN maturity_level = 'L3_DOCUMENTED_NOT_IMPLEMENTED'           THEN 50
        WHEN maturity_level = 'L6_IMPLEMENTED_NOT_DOCUMENTED'           THEN 50
        WHEN maturity_level = 'L2_DOCUMENTATION_IN_PROGRESS'            THEN 25
        WHEN maturity_level = 'L1_NOT_DOCUMENTED_NOT_IMPLEMENTED'       THEN 0
        ELSE 0
      END), 0) AS score_sum,
      COUNT(CASE WHEN maturity_level = 'L1_NOT_DOCUMENTED_NOT_IMPLEMENTED' THEN 1 END) AS missing_count,
      COUNT(CASE
        WHEN maturity_level NOT IN ('L5_DOCUMENTED_IMPLEMENTED','NA_NOT_APPLICABLE')
         AND priority = 'high' THEN 1 END) AS high_gap_count,
      COUNT(CASE
        WHEN maturity_level NOT IN ('L5_DOCUMENTED_IMPLEMENTED','NA_NOT_APPLICABLE')
         AND priority = 'critical' THEN 1 END) AS critical_gap_count
    FROM readiness_checks
    WHERE ai_system_id IN (${placeholders})
    GROUP BY ai_system_id
  `).all(...systemIds) as Row[];

  for (const r of rows) {
    result.set(r.ai_system_id, {
      ai_system_id: r.ai_system_id,
      readiness_score: r.total_non_na > 0 ? Math.round(r.score_sum / r.total_non_na) : null,
      readiness_missing_count: r.missing_count,
      readiness_high_gap_count: r.high_gap_count,
      readiness_critical_gap_count: r.critical_gap_count,
    });
  }
  return result;
}

// ── Repository ────────────────────────────────────────────────────────────────

export function getReadinessCheck(id: string): ReadinessCheck | null {
  const row = db.prepare("SELECT * FROM readiness_checks WHERE id = ?").get(id) as ReadinessRow | undefined;
  if (!row) return null;
  return rowToCheck(row);
}

export function listReadinessChecks(aiSystemId: string): ReadinessCheck[] {
  const rows = db
    .prepare("SELECT * FROM readiness_checks WHERE ai_system_id = ? ORDER BY requirement_area ASC")
    .all(aiSystemId) as ReadinessRow[];
  return rows.map(rowToCheck);
}

export function updateReadinessCheck(id: string, input: unknown): ReadinessCheck | null {
  const existing = getReadinessCheck(id);
  if (!existing) return null;

  validateUpdateInput(input);
  const body = input as UpdateReadinessInput;
  const now = new Date().toISOString();

  const updates: string[] = ["updated_at = ?"];
  const params: unknown[] = [now];

  if (body.maturity_level !== undefined) { updates.push("maturity_level = ?"); params.push(body.maturity_level); }
  if (body.perceived_difficulty !== undefined) { updates.push("perceived_difficulty = ?"); params.push(body.perceived_difficulty ?? null); }
  if (body.evidence_status !== undefined) { updates.push("evidence_status = ?"); params.push(body.evidence_status); }
  if (body.gap_description !== undefined) { updates.push("gap_description = ?"); params.push(body.gap_description); }
  if (body.recommended_action !== undefined) { updates.push("recommended_action = ?"); params.push(body.recommended_action); }
  if (body.owner !== undefined) { updates.push("owner = ?"); params.push(body.owner); }
  if (body.target_date !== undefined) { updates.push("target_date = ?"); params.push(body.target_date ?? null); }
  if (body.priority !== undefined) { updates.push("priority = ?"); params.push(body.priority); }

  params.push(id);
  db.prepare(`UPDATE readiness_checks SET ${updates.join(", ")} WHERE id = ?`).run(...params);

  return getReadinessCheck(id)!;
}

export function deleteReadinessCheck(id: string): boolean {
  const result = db.prepare("DELETE FROM readiness_checks WHERE id = ?").run(id);
  return result.changes > 0;
}

/**
 * Create one ReadinessCheck row per RequirementArea if it doesn't exist yet.
 * Idempotent — safe to call multiple times.
 */
export function bootstrapReadinessChecks(aiSystemId: string): ReadinessCheck[] {
  const existing = listReadinessChecks(aiSystemId);
  const existingAreas = new Set(existing.map((c) => c.requirement_area));

  const now = new Date().toISOString();
  const insert = db.prepare(`
    INSERT INTO readiness_checks (
      id, ai_system_id, requirement_area, maturity_level, perceived_difficulty,
      evidence_status, gap_description, recommended_action, owner,
      target_date, priority, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertAll = db.transaction(() => {
    for (const area of REQUIREMENT_AREAS) {
      if (!existingAreas.has(area)) {
        insert.run(
          randomUUID(),
          aiSystemId,
          area,
          "L1_NOT_DOCUMENTED_NOT_IMPLEMENTED",
          null,
          "none",
          "",
          "",
          "",
          null,
          "medium",
          now,
          now,
        );
      }
    }
  });

  insertAll();
  return listReadinessChecks(aiSystemId);
}
