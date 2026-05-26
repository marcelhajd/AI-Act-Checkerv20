export type {
  AIRole,
  RiskCategory,
  IntakeData,
  QuestionAnswer,
  QuestionType,
  QuestionOption,
  Question,
  TriggeredRule,
  Control,
  GapControl,
  ReadinessScores,
  EvaluationResult,
} from "./types.js";

export { CONTROLS } from "./data/controls.js";
export { QUESTIONS } from "./data/questions.js";
export { evaluateAssessment } from "./engine/rules.js";
