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
