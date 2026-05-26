import type {
  AIRole,
  RiskCategory,
  TriggeredRule,
  IntakeData,
  QuestionAnswer,
  EvaluationResult,
  GapControl,
  ReadinessScores,
} from "../types.js";
import { CONTROLS } from "../data/controls.js";

function getAnswer(answers: QuestionAnswer[], question_id: string): string {
  return answers.find((a) => a.question_id === question_id)?.value ?? "";
}

function determineRole(intake: IntakeData, answers: QuestionAnswer[]): {
  role: AIRole;
  rules: TriggeredRule[];
} {
  const roleHint = getAnswer(answers, "role_hint");
  const modelOrigin = getAnswer(answers, "model_origin");
  const geography = intake.geography;

  const rules: TriggeredRule[] = [];
  let role: AIRole = "unknown";

  if (modelOrigin === "in_house") {
    role = "provider";
    rules.push({
      rule_id: "ROLE-01",
      description: "System is built entirely in-house.",
      article_ref: "Article 3(3), EU AI Act (Regulation 2024/1689)",
      outcome: "Classified as Provider — you develop and/or place the AI system on the market.",
    });
  } else if (modelOrigin === "hybrid") {
    if (roleHint === "provider") {
      role = "provider";
      rules.push({
        rule_id: "ROLE-02",
        description: "Hybrid model origin combined with self-identified provider role.",
        article_ref: "Article 3(3), EU AI Act (Regulation 2024/1689)",
        outcome: "Classified as Provider — hybrid systems with significant in-house development carry provider obligations.",
      });
    } else {
      role = "deployer";
      rules.push({
        rule_id: "ROLE-03",
        description: "Hybrid model origin without confirmed provider role.",
        article_ref: "Articles 3(4), 26, EU AI Act (Regulation 2024/1689)",
        outcome: "Classified as Deployer — where in-house modifications are limited, deployer obligations typically apply.",
      });
    }
  } else if (
    modelOrigin === "third_party_api" ||
    modelOrigin === "third_party_vendor" ||
    modelOrigin === "open_source"
  ) {
    if (geography === "global" || geography === "eu_importing") {
      role = "importer";
      rules.push({
        rule_id: "ROLE-04",
        description: "Third-party model brought into the EU market from outside the EU.",
        article_ref: "Article 3(6), EU AI Act (Regulation 2024/1689)",
        outcome: "Classified as Importer — importer obligations apply when placing third-country AI systems on the EU market.",
      });
    } else {
      role = "deployer";
      rules.push({
        rule_id: "ROLE-05",
        description: "Third-party model used under provider's authority within the EU.",
        article_ref: "Articles 3(4), 26, EU AI Act (Regulation 2024/1689)",
        outcome: "Classified as Deployer — you use a third-party AI system under your own authority.",
      });
    }
  }

  if (roleHint && roleHint !== "unsure" && roleHint !== role && role !== "unknown") {
    rules.push({
      rule_id: "ROLE-06",
      description: `Self-identified role (${roleHint}) differs from model-origin-based classification (${role}). Model origin classification takes precedence.`,
      article_ref: "Article 3, EU AI Act (Regulation 2024/1689)",
      outcome: `Confirm whether your organisation modifies or takes responsibility for the AI system — this may change your role classification.`,
    });
  }

  if (role === "unknown" && roleHint && roleHint !== "unsure") {
    role = roleHint as AIRole;
    rules.push({
      rule_id: "ROLE-07",
      description: "Role determined from self-identification in absence of model origin signal.",
      article_ref: "Article 3, EU AI Act (Regulation 2024/1689)",
      outcome: `Classified as ${role} based on self-identification.`,
    });
  }

  if (role === "unknown") {
    role = "deployer";
    rules.push({
      rule_id: "ROLE-08",
      description: "Insufficient information to determine role; defaulting to Deployer.",
      article_ref: "Article 3(4), EU AI Act (Regulation 2024/1689)",
      outcome: "Defaulted to Deployer. Recommend confirming your position in the value chain.",
    });
  }

  return { role, rules };
}

function determineRiskCategory(intake: IntakeData, answers: QuestionAnswer[]): {
  risk_category: RiskCategory;
  rules: TriggeredRule[];
} {
  const sector = intake.sector;
  const aiFunction = getAnswer(answers, "ai_function");
  const automatedImpact = getAnswer(answers, "automated_individual_impact");
  const biometricId = getAnswer(answers, "biometric_id");
  const realTimeBiometric = getAnswer(answers, "real_time_biometric");
  const socialScoring = getAnswer(answers, "social_scoring");
  const transparency = getAnswer(answers, "transparency_disclosure");
  const gpai = getAnswer(answers, "gpai");

  const rules: TriggeredRule[] = [];
  let risk_category: RiskCategory = "minimal";

  // D1 resolution: "finance" is included — Annex III covers credit/insurance decisions.
  const HIGH_RISK_SECTORS = [
    "employment",
    "education",
    "critical_infrastructure",
    "law_enforcement",
    "migration_border",
    "judicial",
    "healthcare",
    "finance",
  ];

  if (realTimeBiometric === "yes") {
    risk_category = "prohibited";
    rules.push({
      rule_id: "RISK-P01",
      description: "System performs real-time remote biometric identification in publicly accessible spaces.",
      article_ref: "Article 5(1)(h), EU AI Act (Regulation 2024/1689)",
      outcome: "PROHIBITED CANDIDATE — this use case is prohibited under Article 5 unless narrow law enforcement exceptions apply.",
    });
  }

  if (socialScoring === "yes") {
    risk_category = "prohibited";
    rules.push({
      rule_id: "RISK-P02",
      description: "System evaluates/scores individuals based on social behaviour for differential treatment in unrelated contexts.",
      article_ref: "Article 5(1)(c), EU AI Act (Regulation 2024/1689)",
      outcome: "PROHIBITED CANDIDATE — social scoring by public authorities is prohibited under Article 5(1)(c).",
    });
  }

  if (risk_category !== "prohibited") {
    if (biometricId === "yes") {
      risk_category = "high";
      rules.push({
        rule_id: "RISK-H01",
        description: "System performs biometric identification or categorisation of persons.",
        article_ref: "Annex III(1), EU AI Act (Regulation 2024/1689)",
        outcome: "HIGH RISK — biometric identification systems are listed in Annex III as high-risk.",
      });
    }

    if (
      HIGH_RISK_SECTORS.includes(sector) &&
      (aiFunction === "automated_decision" || aiFunction === "decision_support" || automatedImpact === "yes" || automatedImpact === "partial")
    ) {
      risk_category = "high";
      const sectorLabel = sector.replace(/_/g, " ");
      rules.push({
        rule_id: "RISK-H02",
        description: `System operates in the ${sectorLabel} sector and makes or supports decisions affecting individuals.`,
        article_ref: "Annex III, EU AI Act (Regulation 2024/1689)",
        outcome: `HIGH RISK — AI systems in the ${sectorLabel} sector that support or automate decisions affecting individuals are listed in Annex III.`,
      });
    }

    if (sector === "critical_infrastructure" && aiFunction === "monitoring") {
      risk_category = "high";
      rules.push({
        rule_id: "RISK-H03",
        description: "System performs monitoring in critical infrastructure (energy, water, transport).",
        article_ref: "Annex III(2), EU AI Act (Regulation 2024/1689)",
        outcome: "HIGH RISK — safety components of critical infrastructure management systems are Annex III high-risk.",
      });
    }
  }

  // D3 resolution: limited-risk / transparency rules fire regardless of high-risk or prohibited
  // classification. Article 50 transparency obligations apply in parallel with Annex III obligations.
  // The rule is added to triggered_rules but does NOT upgrade the category when already high/prohibited.
  if (transparency === "no" && aiFunction !== "automated_decision") {
    rules.push({
      rule_id: "RISK-L01",
      description: "System interacts with users but does not disclose AI interaction.",
      article_ref: "Article 50, EU AI Act (Regulation 2024/1689)",
      outcome: "LIMITED RISK — transparency obligations apply. Users must be informed they are interacting with an AI system.",
    });
    if (risk_category === "minimal") risk_category = "limited";
  }

  if (aiFunction === "content_generation") {
    rules.push({
      rule_id: "RISK-L02",
      description: "System generates synthetic content (text, images, audio, or video).",
      article_ref: "Article 50(2–4), EU AI Act (Regulation 2024/1689)",
      outcome: "LIMITED RISK — content generation systems must label AI-generated outputs in a machine-readable format.",
    });
    if (risk_category === "minimal") risk_category = "limited";
  }

  if (gpai === "yes") {
    rules.push({
      rule_id: "RISK-L03",
      description: "System is identified as a general-purpose AI (GPAI) model made available to third parties.",
      article_ref: "Articles 51–56, EU AI Act (Regulation 2024/1689)",
      outcome: "LIMITED RISK (GPAI) — Title V GPAI obligations apply, including technical documentation, copyright policy, and usage guidance.",
    });
    if (risk_category === "minimal") risk_category = "limited";
  }

  // D3 resolution: RISK-L04 (marketing sector rule) included — was absent from backend.
  if (
    intake.sector === "marketing" &&
    (aiFunction === "monitoring" || aiFunction === "content_generation" || aiFunction === "recommendation")
  ) {
    rules.push({
      rule_id: "RISK-L04",
      description: "System operates in marketing and performs monitoring, content generation, or profiling-adjacent recommendation.",
      article_ref: "Article 50, EU AI Act (Regulation 2024/1689)",
      outcome: "LIMITED RISK — transparency obligations apply. Users must be informed of AI interaction. Review Article 50 requirements.",
    });
    if (risk_category === "minimal") risk_category = "limited";
  }

  if (risk_category === "minimal") {
    rules.push({
      rule_id: "RISK-M01",
      description: "No high-risk, limited-risk, or prohibited indicators detected.",
      article_ref: "Recital 48, EU AI Act (Regulation 2024/1689)",
      outcome: "MINIMAL RISK — no mandatory obligations under the AI Act. Voluntary code of conduct is recommended.",
    });
  }

  return { risk_category, rules };
}

// D2 resolution: "unsure" answers score +0.5 (partial credit), matching frontend behaviour.
// This is more nuanced than the backend's binary 0/1 scoring and better reflects genuine uncertainty.
function computeConfidence(answers: QuestionAnswer[]): number {
  const keyQuestions = [
    "role_hint",
    "ai_function",
    "model_origin",
    "automated_individual_impact",
    "biometric_id",
    "social_scoring",
    "real_time_biometric",
  ];
  let score = 0;
  for (const q of keyQuestions) {
    const val = getAnswer(answers, q);
    if (val !== "" && val !== "unsure") score += 1;
    else if (val === "unsure") score += 0.5;
  }
  return Math.round((score / keyQuestions.length) * 100);
}

function computeReadinessScores(answers: QuestionAnswer[]): ReadinessScores {
  const implementationQuestions = [
    "human_oversight",
    "transparency_disclosure",
    "logging_enabled",
    "safeguards",
  ];

  const evidenceQuestions = [
    "technical_docs",
    "bias_testing",
    "risk_assessment",
    "logging_enabled",
  ];

  const ownershipQuestions = [
    "conformity_assessment",
    "post_market_monitoring",
    "risk_assessment",
    "human_oversight",
  ];

  function scoreGroup(questions: string[]): number {
    let points = 0;
    let total = 0;
    for (const q of questions) {
      const val = getAnswer(answers, q);
      if (val === "") continue;
      total++;
      if (val === "yes") points += 1;
      else if (val === "partial") points += 0.5;
    }
    return total > 0 ? Math.round((points / total) * 100) : 0;
  }

  return {
    implementation_readiness_pct: scoreGroup(implementationQuestions),
    evidence_completeness_pct: scoreGroup(evidenceQuestions),
    ownership_coverage_pct: scoreGroup(ownershipQuestions),
  };
}

function buildGaps(
  answers: QuestionAnswer[],
  role: AIRole,
  risk_category: RiskCategory,
  applicableControls: ReturnType<typeof getApplicableControls>
): GapControl[] {
  const humanOversight = getAnswer(answers, "human_oversight");
  const transparency = getAnswer(answers, "transparency_disclosure");
  const logging = getAnswer(answers, "logging_enabled");
  const technicalDocs = getAnswer(answers, "technical_docs");
  const biasTesting = getAnswer(answers, "bias_testing");
  const riskAssessment = getAnswer(answers, "risk_assessment");
  const conformity = getAnswer(answers, "conformity_assessment");
  const postMarket = getAnswer(answers, "post_market_monitoring");
  const safeguards = getAnswer(answers, "safeguards");

  const statusMap: Record<string, GapControl["status"]> = {
    C005: humanOversight === "yes" ? "implemented" : humanOversight === "partial" ? "partial" : "not_started",
    C015: transparency === "yes" ? "implemented" : transparency === "partial" ? "partial" : "not_started",
    C004: logging === "yes" ? "implemented" : logging === "partial" ? "partial" : "not_started",
    C002: technicalDocs === "yes" ? "implemented" : technicalDocs === "partial" ? "partial" : "not_started",
    C003: biasTesting === "yes" ? "implemented" : biasTesting === "partial" ? "partial" : "not_started",
    C001: riskAssessment === "yes" ? "implemented" : riskAssessment === "partial" ? "partial" : "not_started",
    C006: conformity === "yes" ? "implemented" : conformity === "partial" ? "partial" : "not_started",
    C008: postMarket === "yes" ? "implemented" : postMarket === "partial" ? "partial" : "not_started",
    C009: safeguards === "yes" ? "implemented" : safeguards === "partial" ? "partial" : "not_started",
  };

  return applicableControls.map((control) => ({
    control,
    status: statusMap[control.control_id] ?? "not_started",
    evidence_available: statusMap[control.control_id] === "implemented",
    owner_assigned: false,
  }));
}

function getApplicableControls(role: AIRole, risk_category: RiskCategory) {
  return CONTROLS.filter(
    (c) =>
      (c.roles.includes(role) || role === "unknown") &&
      (c.risk_levels.includes(risk_category) ||
        (risk_category === "prohibited" && c.risk_levels.includes("prohibited")) ||
        (risk_category === "high" && c.risk_levels.includes("high")) ||
        (risk_category === "limited" && c.risk_levels.includes("limited")) ||
        (risk_category === "minimal" && c.risk_levels.includes("minimal")))
  );
}

// D4 resolution: full human-readable sector label map from frontend — more user-friendly than
// raw sector.replace(/_/g, " ").
function buildExplanationSummary(
  role: AIRole,
  risk_category: RiskCategory,
  confidence: number,
  intake: IntakeData
): string {
  const riskLabels: Record<RiskCategory, string> = {
    prohibited: "Prohibited Use Candidate",
    high: "High Risk",
    limited: "Limited Risk",
    minimal: "Minimal Risk",
    unknown: "Undetermined Risk",
  };

  const roleLabels: Record<AIRole, string> = {
    provider: "Provider",
    deployer: "Deployer",
    importer: "Importer",
    distributor: "Distributor",
    unknown: "Unknown",
  };

  const company = intake.company_name || "Your organisation";
  const sectorLabels: Record<string, string> = {
    employment: "Employment & HR",
    education: "Education & Training",
    healthcare: "Healthcare & Medical",
    critical_infrastructure: "Critical Infrastructure",
    law_enforcement: "Law Enforcement",
    migration_border: "Migration & Border Control",
    judicial: "Judicial & Legal",
    finance: "Financial Services",
    marketing: "Marketing & Advertising",
    other: "General Business",
  };
  const sector = sectorLabels[intake.sector] ?? intake.sector.replace(/_/g, " ");

  return (
    `${company} appears to be acting as a ${roleLabels[role]} in the ${sector} sector. ` +
    `Based on the information provided, this AI system is classified as ${riskLabels[risk_category]}. ` +
    `Classification confidence is ${confidence}%. ` +
    (risk_category === "prohibited"
      ? "Urgent legal review is required before any deployment."
      : risk_category === "high"
      ? "Full Annex III compliance obligations apply."
      : risk_category === "limited"
      ? "Transparency obligations apply. Review Article 50 requirements."
      : "No mandatory AI Act obligations, but a voluntary code of conduct is advisable.") +
    " This assessment is informational only and does not constitute legal advice."
  );
}

export function evaluateAssessment(
  intake: IntakeData,
  answers: QuestionAnswer[]
): EvaluationResult {
  const { role, rules: roleRules } = determineRole(intake, answers);
  const { risk_category, rules: riskRules } = determineRiskCategory(intake, answers);
  const confidence = computeConfidence(answers);
  const readiness_scores = computeReadinessScores(answers);

  const applicable_controls = getApplicableControls(role, risk_category);
  const gaps = buildGaps(answers, role, risk_category, applicable_controls);

  const triggered_rules = [...roleRules, ...riskRules];
  const explanation_summary = buildExplanationSummary(role, risk_category, confidence, intake);

  return {
    role,
    risk_category,
    confidence,
    triggered_rules,
    applicable_controls,
    gaps,
    readiness_scores,
    explanation_summary,
    intake,
    answers,
  };
}
