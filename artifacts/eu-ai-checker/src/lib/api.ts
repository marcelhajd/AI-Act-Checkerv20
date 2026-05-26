import type { IntakeData, QuestionAnswer, EvaluationResult } from "../types";

const BASE = "/api";

export interface CreateAssessmentResponse {
  id: string;
  company_name: string;
  sector: string;
  company_size: string;
  geography: string;
}

export interface EvaluateResponse extends EvaluationResult {
  result_id: string;
  saved_at: string;
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    // Always include cookies so the HTTP-only session cookie is sent for protected routes
    credentials: "include",
    ...options,
  });
  if (!res.ok) {
    let detail = "";
    try {
      const body = await res.json();
      detail = body.error ?? body.detail ?? JSON.stringify(body);
    } catch {
      detail = await res.text();
    }
    throw new Error(`API ${res.status}: ${detail}`);
  }
  // Handle empty responses (204 No Content or zero-length body)
  if (res.status === 204) return undefined as T;
  if (res.headers.get("content-length") === "0") return undefined as T;
  return res.json() as Promise<T>;
}

export function createAssessment(intake: IntakeData): Promise<CreateAssessmentResponse> {
  return request<CreateAssessmentResponse>("/assessments", {
    method: "POST",
    body: JSON.stringify(intake),
  });
}

export function saveAnswers(assessmentId: string, answers: QuestionAnswer[]): Promise<void> {
  return request<void>(`/assessments/${assessmentId}/answers`, {
    method: "POST",
    body: JSON.stringify(answers),
  });
}

export function evaluateAssessment(assessmentId: string): Promise<EvaluateResponse> {
  return request<EvaluateResponse>(`/assessments/${assessmentId}/evaluate`, {
    method: "POST",
  });
}

export function getResult(assessmentId: string): Promise<EvaluateResponse> {
  return request<EvaluateResponse>(`/assessments/${assessmentId}/result`);
}

export function saveEmail(assessmentId: string, email: string): Promise<{ success: boolean }> {
  return request<{ success: boolean }>(`/assessments/${assessmentId}/email`, {
    method: "PATCH",
    body: JSON.stringify({ email }),
  });
}

export interface AssessmentListRow {
  id: string;
  company_name: string;
  sector: string;
  company_size: string;
  email: string | null;
  created_at: string;
  result_id: string | null;
  role: string | null;
  risk_category: string | null;
  confidence: number | null;
  readiness_implementation: number | null;
  readiness_evidence: number | null;
  readiness_ownership: number | null;
  updated_at: string | null;
}

export function listAssessments(): Promise<AssessmentListRow[]> {
  return request<AssessmentListRow[]>("/assessments");
}

export function deleteAssessment(assessmentId: string): Promise<{ success: boolean }> {
  return request<{ success: boolean }>(`/assessments/${assessmentId}`, {
    method: "DELETE",
  });
}

export interface UserAnswersRecord {
  id: string;
  created_at: string;
  updated_at: string;
}

export function createUserAnswers(payload: unknown): Promise<UserAnswersRecord> {
  return request<UserAnswersRecord>("/user-answers", {
    method: "POST",
    body: JSON.stringify({ answers: payload }),
  });
}

export interface DbStatusResponse {
  ok: boolean;
  db_path: string;
  counts: {
    assessments: number;
    answers: number;
    results: number;
    gaps: number;
    user_answers: number;
    checker_sessions: number;
  };
  now: string;
}

export function getDbStatus(): Promise<DbStatusResponse> {
  return request<DbStatusResponse>("/debug/db-status");
}

// ── AI System Inventory ───────────────────────────────────────────────────────

export type AISystemStatus = "planned" | "in_development" | "pilot" | "in_production" | "deprecated";
export type EUNexus = "yes" | "no" | "uncertain";

export interface AISystem {
  // Phase 5b — optional readiness score fields (present when include_readiness_score=true)
  readiness_score?: number | null;
  readiness_missing_count?: number | null;
  readiness_high_gap_count?: number | null;
  readiness_critical_gap_count?: number | null;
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
  obligations_assessed?: boolean;
  obligations_note?: string;
  next_review?: string | null;
  review_trigger?: string;
  assessment_id?: string | null;
}

export interface AISystemListResponse {
  total: number;
  systems: AISystem[];
}

export interface AISystemFilters {
  status?: string;
  role?: string;
  risk_tier?: string;
}

export function createAISystem(input: CreateAISystemInput): Promise<AISystem> {
  return request<AISystem>("/ai-systems", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function listAISystems(filters?: AISystemFilters, includeReadinessScore = false): Promise<AISystemListResponse> {
  const params = new URLSearchParams();
  if (filters?.status) params.set("status", filters.status);
  if (filters?.role) params.set("role", filters.role);
  if (filters?.risk_tier) params.set("risk_tier", filters.risk_tier);
  if (includeReadinessScore) params.set("include_readiness_score", "true");
  const qs = params.toString();
  return request<AISystemListResponse>(`/ai-systems${qs ? "?" + qs : ""}`);
}

export function getAISystem(id: string): Promise<AISystem> {
  return request<AISystem>(`/ai-systems/${id}`);
}

export function updateAISystem(id: string, input: UpdateAISystemInput): Promise<AISystem> {
  return request<AISystem>(`/ai-systems/${id}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function deleteAISystem(id: string): Promise<void> {
  return request<void>(`/ai-systems/${id}`, { method: "DELETE" });
}

// ── Evidence ──────────────────────────────────────────────────────────────────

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

export const EVIDENCE_TYPE_LABELS: Record<EvidenceType, string> = {
  system_description: "System Description",
  provider_documentation: "Provider Documentation",
  instructions_for_use: "Instructions for Use",
  marketing_or_sales_material: "Marketing / Sales Material",
  terms_of_service: "Terms of Service",
  vendor_contract: "Vendor Contract",
  human_oversight_process: "Human Oversight Process",
  data_governance_note: "Data Governance Note",
  risk_management_note: "Risk Management Note",
  technical_documentation: "Technical Documentation",
  logging_or_records: "Logging / Records",
  post_market_monitoring: "Post-Market Monitoring",
  incident_management: "Incident Management",
  other: "Other",
};

export const EVIDENCE_STATUS_LABELS: Record<EvidenceStatus, string> = {
  missing: "Missing",
  planned: "Planned",
  collected: "Collected",
  reviewed: "Reviewed",
  accepted: "Accepted",
  not_applicable: "N/A",
};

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

export interface EvidenceListResponse {
  total: number;
  items: EvidenceItem[];
}

export function listEvidence(aiSystemId: string): Promise<EvidenceListResponse> {
  return request<EvidenceListResponse>(`/evidence?ai_system_id=${encodeURIComponent(aiSystemId)}`);
}

export function createEvidence(input: CreateEvidenceInput): Promise<EvidenceItem> {
  return request<EvidenceItem>("/evidence", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateEvidence(id: string, input: UpdateEvidenceInput): Promise<EvidenceItem> {
  return request<EvidenceItem>(`/evidence/${id}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function deleteEvidence(id: string): Promise<void> {
  return request<void>(`/evidence/${id}`, { method: "DELETE" });
}

// ── Action Items ──────────────────────────────────────────────────────────────

export type ActionItemStatus = "open" | "in_progress" | "blocked" | "completed" | "cancelled";
export type ActionItemPriority = "critical" | "high" | "medium" | "low";
export type ActionItemSource = "manual" | "readiness_gap";

export const ACTION_STATUS_LABELS: Record<ActionItemStatus, string> = {
  open: "Open",
  in_progress: "In Progress",
  blocked: "Blocked",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const ACTION_PRIORITY_LABELS: Record<ActionItemPriority, string> = {
  critical: "Critical",
  high: "High",
  medium: "Medium",
  low: "Low",
};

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

export interface CreateActionItemInput {
  ai_system_id: string;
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

export interface ActionItemListResponse {
  total: number;
  items: ActionItem[];
}

export interface GenerateFromReadinessResponse {
  created: number;
  items: ActionItem[];
}

export function listActionItems(aiSystemId: string): Promise<ActionItemListResponse> {
  return request<ActionItemListResponse>(`/action-items?ai_system_id=${encodeURIComponent(aiSystemId)}`);
}

export function getActionItem(id: string): Promise<ActionItem> {
  return request<ActionItem>(`/action-items/${id}`);
}

export function createActionItem(input: CreateActionItemInput): Promise<ActionItem> {
  return request<ActionItem>("/action-items", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateActionItem(id: string, input: UpdateActionItemInput): Promise<ActionItem> {
  return request<ActionItem>(`/action-items/${id}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function deleteActionItem(id: string): Promise<void> {
  return request<void>(`/action-items/${id}`, { method: "DELETE" });
}

export function generateActionsFromReadiness(aiSystemId: string): Promise<GenerateFromReadinessResponse> {
  return request<GenerateFromReadinessResponse>(
    `/action-items/generate-from-readiness/${encodeURIComponent(aiSystemId)}`,
    { method: "POST" },
  );
}

// ── Readiness ─────────────────────────────────────────────────────────────────

export type MaturityLevel =
  | "L1_NOT_DOCUMENTED_NOT_IMPLEMENTED"
  | "L2_DOCUMENTATION_IN_PROGRESS"
  | "L3_DOCUMENTED_NOT_IMPLEMENTED"
  | "L4_DOCUMENTED_IMPLEMENTATION_IN_PROGRESS"
  | "L5_DOCUMENTED_IMPLEMENTED"
  | "L6_IMPLEMENTED_NOT_DOCUMENTED"
  | "NA_NOT_APPLICABLE";

export type ReadinessDifficulty = "high" | "medium" | "low";
export type ReadinessEvidenceStatus = "none" | "partial" | "sufficient" | "not_applicable";
export type ReadinessPriority = "critical" | "high" | "medium" | "low";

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

export interface ArticleRef {
  articles: string[];
}

/** EU AI Act article references for each of the 12 readiness requirement areas.
 *  This mapping is a compliance aid only — verify against the final/current AI Act
 *  text and applicable guidance before relying on it in legal proceedings. */
export const AREA_ARTICLE_REFS: Record<RequirementArea, ArticleRef> = {
  QUALITY_MANAGEMENT_SYSTEM:   { articles: ["Art. 17"] },
  RISK_MANAGEMENT_SYSTEM:      { articles: ["Art. 9"] },
  DATA_AND_DATA_GOVERNANCE:    { articles: ["Art. 10"] },
  HUMAN_OVERSIGHT:             { articles: ["Art. 14"] },
  TRANSPARENCY:                { articles: ["Art. 13", "Art. 50"] },
  ACCURACY:                    { articles: ["Art. 15"] },
  ROBUSTNESS:                  { articles: ["Art. 15"] },
  CYBERSECURITY:               { articles: ["Art. 15"] },
  RECORDS_LOGGING:             { articles: ["Art. 12"] },
  TECHNICAL_DOCUMENTATION:     { articles: ["Art. 11", "Annex IV"] },
  POST_MARKET_MONITORING:      { articles: ["Art. 72"] },
  SERIOUS_INCIDENT_MANAGEMENT: { articles: ["Art. 73"] },
};

export const REQUIREMENT_AREA_LABELS: Record<RequirementArea, string> = {
  QUALITY_MANAGEMENT_SYSTEM: "Quality Management System",
  RISK_MANAGEMENT_SYSTEM: "Risk Management System",
  DATA_AND_DATA_GOVERNANCE: "Data & Data Governance",
  HUMAN_OVERSIGHT: "Human Oversight",
  TRANSPARENCY: "Transparency",
  ACCURACY: "Accuracy",
  ROBUSTNESS: "Robustness",
  CYBERSECURITY: "Cybersecurity",
  RECORDS_LOGGING: "Records & Logging",
  TECHNICAL_DOCUMENTATION: "Technical Documentation",
  POST_MARKET_MONITORING: "Post-Market Monitoring",
  SERIOUS_INCIDENT_MANAGEMENT: "Serious Incident Management",
};

export const MATURITY_LABELS: Record<MaturityLevel, string> = {
  L1_NOT_DOCUMENTED_NOT_IMPLEMENTED: "L1 — Not Documented / Not Implemented",
  L2_DOCUMENTATION_IN_PROGRESS: "L2 — Documentation in Progress",
  L3_DOCUMENTED_NOT_IMPLEMENTED: "L3 — Documented, Not Implemented",
  L4_DOCUMENTED_IMPLEMENTATION_IN_PROGRESS: "L4 — Implementation in Progress",
  L5_DOCUMENTED_IMPLEMENTED: "L5 — Documented & Implemented",
  L6_IMPLEMENTED_NOT_DOCUMENTED: "L6 — Implemented, Not Documented",
  NA_NOT_APPLICABLE: "N/A — Not Applicable",
};

export const MATURITY_SCORE: Record<MaturityLevel, number | null> = {
  L1_NOT_DOCUMENTED_NOT_IMPLEMENTED: 0,
  L2_DOCUMENTATION_IN_PROGRESS: 25,
  L3_DOCUMENTED_NOT_IMPLEMENTED: 50,
  L4_DOCUMENTED_IMPLEMENTATION_IN_PROGRESS: 75,
  L5_DOCUMENTED_IMPLEMENTED: 100,
  L6_IMPLEMENTED_NOT_DOCUMENTED: 50,
  NA_NOT_APPLICABLE: null, // excluded from denominator
};

export interface ReadinessCheck {
  id: string;
  ai_system_id: string;
  requirement_area: RequirementArea;
  maturity_level: MaturityLevel;
  perceived_difficulty: ReadinessDifficulty | null;
  evidence_status: ReadinessEvidenceStatus;
  gap_description: string;
  recommended_action: string;
  owner: string;
  target_date: string | null;
  priority: ReadinessPriority;
  created_at: string;
  updated_at: string;
}

export interface UpdateReadinessInput {
  maturity_level?: MaturityLevel;
  perceived_difficulty?: ReadinessDifficulty | null;
  evidence_status?: ReadinessEvidenceStatus;
  gap_description?: string;
  recommended_action?: string;
  owner?: string;
  target_date?: string | null;
  priority?: ReadinessPriority;
}

export interface ReadinessListResponse {
  total: number;
  checks: ReadinessCheck[];
}

export interface ReadinessBootstrapResponse {
  total: number;
  checks: ReadinessCheck[];
}

export function listReadinessChecks(aiSystemId: string): Promise<ReadinessListResponse> {
  return request<ReadinessListResponse>(`/readiness?ai_system_id=${encodeURIComponent(aiSystemId)}`);
}

export function bootstrapReadiness(aiSystemId: string): Promise<ReadinessBootstrapResponse> {
  return request<ReadinessBootstrapResponse>(`/readiness/bootstrap/${encodeURIComponent(aiSystemId)}`, {
    method: "POST",
  });
}

export function updateReadinessCheck(id: string, input: UpdateReadinessInput): Promise<ReadinessCheck> {
  return request<ReadinessCheck>(`/readiness/${id}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

// ── Classification ────────────────────────────────────────────────────────────

export interface ClassificationTriggeredRule {
  rule_id: string;
  description: string;
  article_ref: string;
  outcome: string;
}

export interface ClassificationGap {
  control_id: string;
  title: string;
  priority: string;
  legal_basis_stub: string;
  status: string;
  evidence_available: boolean;
  owner_assigned: boolean;
}

export interface ClassificationReadinessScores {
  implementation_readiness_pct: number;
  evidence_completeness_pct: number;
  ownership_coverage_pct: number;
}

export interface ClassificationResult {
  ai_system_id: string;
  assessment_id: string | null;
  classified: boolean;
  result_id?: string;
  role?: string;
  risk_category?: string;
  confidence?: number;
  explanation_summary?: string;
  readiness_scores?: ClassificationReadinessScores;
  triggered_rules?: ClassificationTriggeredRule[];
  gaps?: ClassificationGap[];
  saved_at?: string;
  updated_at?: string;
}

export function getClassification(aiSystemId: string): Promise<ClassificationResult> {
  return request<ClassificationResult>(`/ai-systems/${encodeURIComponent(aiSystemId)}/classification`);
}

// ── Dashboard ─────────────────────────────────────────────────────────────────

export interface DashboardSystemSummary {
  id: string;
  name: string;
  owner: string;
  risk_tier: string;
  role: string;
  status: string;
  created_at?: string;
  next_review?: string | null;
}

export interface DashboardSummary {
  total_systems: number;
  systems_by_risk_tier: Record<string, number>;
  systems_by_status: Record<string, number>;
  systems_by_role: Record<string, number>;
  average_readiness_score: number | null;
  systems_without_readiness: number;
  systems_with_critical_gaps: number;
  systems_with_high_gaps: number;
  total_open_actions: number;
  total_overdue_actions: number;
  total_evidence_items: number;
  systems_needing_review_soon: DashboardSystemSummary[];
  recent_systems: DashboardSystemSummary[];
  top_risk_systems: DashboardSystemSummary[];
}

export function getDashboardSummary(): Promise<DashboardSummary> {
  return request<DashboardSummary>("/dashboard/summary");
}

// ── Assessment preview (for Link Assessment wizard) ───────────────────────────

export interface AssessmentPreview {
  found: boolean;
  evaluated: boolean;
  assessment_id?: string;
  role?: string;
  risk_category?: string;
  confidence?: number;
  explanation_summary?: string;
}

export function getAssessmentPreview(assessmentId: string): Promise<AssessmentPreview> {
  return request<AssessmentPreview>(`/assessments/${encodeURIComponent(assessmentId)}/classification-preview`);
}

export interface RecentAssessment {
  assessment_id: string;
  company_name: string | null;
  sector: string;
  company_size: string;
  created_at: string;
  evaluated: boolean;
  role: string | null;
  risk_category: string | null;
  confidence: number | null;
  explanation_summary: string | null;
}

export function getRecentAssessments(limit = 20): Promise<RecentAssessment[]> {
  return request<RecentAssessment[]>(`/assessments/recent?limit=${limit}`);
}

// ── Auth ──────────────────────────────────────────────────────────────────────

export interface AuthMeResponse {
  authenticated: boolean;
}

/** Returns current auth status. Never throws — returns { authenticated: false } on error. */
export async function getAuthMe(): Promise<AuthMeResponse> {
  try {
    return await request<AuthMeResponse>("/auth/me");
  } catch {
    return { authenticated: false };
  }
}

/** Attempt login with password. Throws on failure (wrong password, server error). */
export function login(password: string): Promise<{ ok: boolean }> {
  return request<{ ok: boolean }>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ password }),
  });
}

/** Log out. Always resolves (logout is best-effort). */
export async function logout(): Promise<void> {
  try {
    await request<{ ok: boolean }>("/auth/logout", { method: "POST" });
  } catch {
    // Logout is best-effort — ignore server errors
  }
}
