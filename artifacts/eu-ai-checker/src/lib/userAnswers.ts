import type { IntakeData, QuestionAnswer } from "../types";

export interface SavedAnswersPayload {
  intake: IntakeData;
  answers: QuestionAnswer[];
}

export interface UserAnswersRecord {
  id: string;
  created_at: string;
  updated_at: string;
  answers: SavedAnswersPayload;
}

const BASE = "/api/user-answers";

export async function apiSaveAnswers(
  id: string,
  payload: SavedAnswersPayload
): Promise<UserAnswersRecord> {
  const res = await fetch(`${BASE}/${encodeURIComponent(id)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ answers: payload }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({})) as { error?: string };
    throw new Error(body.error ?? `HTTP ${res.status}`);
  }
  return res.json() as Promise<UserAnswersRecord>;
}

export async function apiLoadAnswers(id: string): Promise<UserAnswersRecord | null> {
  const res = await fetch(`${BASE}/${encodeURIComponent(id)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json() as Promise<UserAnswersRecord>;
}

export async function apiListAnswers(): Promise<UserAnswersRecord[]> {
  const res = await fetch(BASE);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json() as Promise<UserAnswersRecord[]>;
}

export async function apiDeleteAnswers(id: string): Promise<void> {
  const res = await fetch(`${BASE}/${encodeURIComponent(id)}`, { method: "DELETE" });
  if (!res.ok && res.status !== 404) throw new Error(`HTTP ${res.status}`);
}

// ── localStorage key for persisting the user-answers record id ────────────────
const UA_ID_KEY = "ai_act_ua_id_v1";

export function loadUAId(): string | null {
  try { return localStorage.getItem(UA_ID_KEY); } catch { return null; }
}
export function storeUAId(id: string | null): void {
  try {
    if (id) localStorage.setItem(UA_ID_KEY, id);
    else localStorage.removeItem(UA_ID_KEY);
  } catch { }
}
