import type { IntakeData, QuestionAnswer, EvaluationResult } from "../types";

const INTAKE_KEY = "ai_act_intake_v2";
const ANSWERS_KEY = "ai_act_answers_v2";
const RESULT_KEY = "ai_act_result_v2";
const ASSESSMENT_ID_KEY = "ai_act_assessment_id_v2";

export function saveIntake(data: IntakeData): void {
  try { localStorage.setItem(INTAKE_KEY, JSON.stringify(data)); } catch { }
}

export function loadIntake(): IntakeData | null {
  try {
    const raw = localStorage.getItem(INTAKE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as IntakeData;
  } catch { return null; }
}

export function saveQAnswers(answers: QuestionAnswer[]): void {
  try { localStorage.setItem(ANSWERS_KEY, JSON.stringify(answers)); } catch { }
}

export function loadQAnswers(): QuestionAnswer[] {
  try {
    const raw = localStorage.getItem(ANSWERS_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as QuestionAnswer[];
  } catch { return []; }
}

export function saveResult(result: EvaluationResult): void {
  try { localStorage.setItem(RESULT_KEY, JSON.stringify(result)); } catch { }
}

export function loadResult(): EvaluationResult | null {
  try {
    const raw = localStorage.getItem(RESULT_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as EvaluationResult;
  } catch { return null; }
}

export function saveAssessmentId(id: string): void {
  try { localStorage.setItem(ASSESSMENT_ID_KEY, id); } catch { }
}

export function loadAssessmentId(): string | null {
  try { return localStorage.getItem(ASSESSMENT_ID_KEY); } catch { return null; }
}

export function clearAll(): void {
  try {
    localStorage.removeItem(INTAKE_KEY);
    localStorage.removeItem(ANSWERS_KEY);
    localStorage.removeItem(RESULT_KEY);
    localStorage.removeItem(ASSESSMENT_ID_KEY);
  } catch { }
}

export function saveAnswers(data: unknown): void {
  try { localStorage.setItem("ai_act_legacy", JSON.stringify(data)); } catch { }
}

export function loadAnswers(): Record<string, unknown> {
  try {
    const raw = localStorage.getItem("ai_act_legacy");
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, unknown>;
  } catch { return {}; }
}

export function clearAnswers(): void {
  try { localStorage.removeItem("ai_act_legacy"); } catch { }
}
