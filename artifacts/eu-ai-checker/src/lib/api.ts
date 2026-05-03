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
