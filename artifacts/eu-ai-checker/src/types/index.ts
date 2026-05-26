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
} from "@workspace/compliance-engine";

export type AnswerValue = "yes" | "partial" | "no" | "unsure" | null;

export interface ModuleAnswers {
  [itemId: string]: AnswerValue;
}

export interface AssessmentAnswers {
  [moduleId: number]: ModuleAnswers;
}

export interface ModuleScore {
  moduleId: number;
  moduleName: string;
  score: number;
  totalItems: number;
  yesCount: number;
  partialCount: number;
  noCount: number;
  completedItems: number;
}

export interface AssessmentResults {
  overallScore: number;
  moduleScores: ModuleScore[];
  gaps: GapItem[];
}

export interface GapItem {
  moduleId: number;
  moduleName: string;
  itemId: string;
  itemText: string;
  articleRef: string;
  answer: AnswerValue;
}

export type Screen = "welcome" | "intake" | "questionnaire" | "results" | "admin" | "dashboard" | "inventory" | "system_detail" | "report";

export type RiskLevel = "high" | "uncertain" | "low";
