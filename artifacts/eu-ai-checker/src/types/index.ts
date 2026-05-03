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

export type Screen = "welcome" | "intake" | "questionnaire" | "results" | "admin";

export type RiskLevel = "high" | "uncertain" | "low";

export type AIRole = "provider" | "deployer" | "importer" | "distributor" | "unknown";
export type RiskCategory = "prohibited" | "high" | "limited" | "minimal" | "unknown";

export interface IntakeData {
  company_name: string;
  sector: string;
  company_size: string;
  geography: string;
}

export interface QuestionAnswer {
  question_id: string;
  value: string;
}

export type QuestionType = "text" | "single_choice" | "multi_choice" | "yes_no_partial";

export interface QuestionOption {
  value: string;
  label: string;
  description?: string;
}

export interface Question {
  id: string;
  text: string;
  subtext?: string;
  type: QuestionType;
  options?: QuestionOption[];
  articleRef?: string;
  skipIf?: { question_id: string; values: string[] };
}

export interface TriggeredRule {
  rule_id: string;
  description: string;
  article_ref: string;
  outcome: string;
}

export interface Control {
  control_id: string;
  title: string;
  description: string;
  legal_basis_stub: string;
  roles: AIRole[];
  risk_levels: RiskCategory[];
  required_evidence_examples: string[];
  priority: "P1" | "P2" | "P3";
}

export interface GapControl {
  control: Control;
  status: "not_started" | "partial" | "implemented";
  evidence_available: boolean;
  owner_assigned: boolean;
}

export interface ReadinessScores {
  implementation_readiness_pct: number;
  evidence_completeness_pct: number;
  ownership_coverage_pct: number;
}

export interface EvaluationResult {
  role: AIRole;
  risk_category: RiskCategory;
  confidence: number;
  triggered_rules: TriggeredRule[];
  applicable_controls: Control[];
  gaps: GapControl[];
  readiness_scores: ReadinessScores;
  explanation_summary: string;
  intake: IntakeData;
  answers: QuestionAnswer[];
}
