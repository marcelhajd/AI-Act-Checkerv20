import type { AssessmentAnswers } from "../types";

const STORAGE_KEY = "lexratio_eu_ai_assessment";

export function saveAnswers(answers: AssessmentAnswers): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(answers));
  } catch {
  }
}

export function loadAnswers(): AssessmentAnswers | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AssessmentAnswers;
  } catch {
    return null;
  }
}

export function clearAnswers(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
  }
}
