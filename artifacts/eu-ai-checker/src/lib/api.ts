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

export function listAISystems(filters?: AISystemFilters): Promise<AISystemListResponse> {
  const params = new URLSearchParams();
  if (filters?.status) params.set("status", filters.status);
  if (filters?.role) params.set("role", filters.role);
  if (filters?.risk_tier) params.set("risk_tier", filters.risk_tier);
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
