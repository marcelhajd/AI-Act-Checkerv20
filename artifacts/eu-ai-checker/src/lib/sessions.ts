import type { IntakeData, QuestionAnswer } from "../types";

const BASE = "/api/sessions";

export interface SessionPayload {
  company_name: string;
  sector: string;
  company_size: string;
  geography: string;
  answers: QuestionAnswer[];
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

export interface SessionListResponse {
  total: number;
  sessions: CheckerSession[];
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (res.status === 204) return undefined as T;
  const body = await res.json();
  if (!res.ok) throw new Error((body as { detail?: string }).detail ?? JSON.stringify(body));
  return body as T;
}

export function buildPayload(intake: IntakeData, answers: QuestionAnswer[], label?: string): SessionPayload {
  return {
    company_name: intake.company_name,
    sector: intake.sector,
    company_size: intake.company_size,
    geography: intake.geography,
    answers,
    label,
  };
}

export function createSession(payload: SessionPayload): Promise<CheckerSession> {
  return request<CheckerSession>("", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function upsertSession(id: string, payload: SessionPayload): Promise<CheckerSession> {
  return request<CheckerSession>(`/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export function loadSession(id: string): Promise<CheckerSession> {
  return request<CheckerSession>(`/${id}`);
}

export function listSessions(limit = 10, offset = 0): Promise<SessionListResponse> {
  return request<SessionListResponse>(`?limit=${limit}&offset=${offset}`);
}

export function deleteSession(id: string): Promise<void> {
  return request<void>(`/${id}`, { method: "DELETE" });
}
