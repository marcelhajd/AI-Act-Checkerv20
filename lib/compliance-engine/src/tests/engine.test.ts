import { evaluateAssessment } from "../engine/rules.js";
import type { IntakeData, QuestionAnswer } from "../types.js";

interface TestCase {
  name: string;
  intake: IntakeData;
  answers: QuestionAnswer[];
  expected: {
    role: string;
    risk_category: string;
    confidence_min: number;
  };
}

const TEST_CASES: TestCase[] = [
  {
    name: "TC01 - Employment HR system (high-risk deployer)",
    intake: { company_name: "HireAI Ltd", sector: "employment", company_size: "sme", geography: "eu_only" },
    answers: [
      { question_id: "role_hint", value: "deployer" },
      { question_id: "ai_function", value: "automated_decision" },
      { question_id: "model_origin", value: "third_party_api" },
      { question_id: "automated_individual_impact", value: "yes" },
      { question_id: "biometric_id", value: "no" },
      { question_id: "social_scoring", value: "no" },
      { question_id: "gpai", value: "no" },
    ],
    expected: { role: "deployer", risk_category: "high", confidence_min: 70 },
  },
  {
    name: "TC02 - Real-time biometric surveillance (prohibited)",
    intake: { company_name: "SurveillanceCo", sector: "law_enforcement", company_size: "large", geography: "eu_only" },
    answers: [
      { question_id: "role_hint", value: "provider" },
      { question_id: "ai_function", value: "monitoring" },
      { question_id: "model_origin", value: "in_house" },
      { question_id: "biometric_id", value: "yes" },
      { question_id: "real_time_biometric", value: "yes" },
      { question_id: "social_scoring", value: "no" },
      { question_id: "automated_individual_impact", value: "yes" },
      { question_id: "gpai", value: "no" },
    ],
    expected: { role: "provider", risk_category: "prohibited", confidence_min: 70 },
  },
  {
    name: "TC03 - Social scoring system (prohibited)",
    intake: { company_name: "SocialScore GmbH", sector: "finance", company_size: "enterprise", geography: "eu_plus" },
    answers: [
      { question_id: "role_hint", value: "provider" },
      { question_id: "ai_function", value: "decision_support" },
      { question_id: "model_origin", value: "in_house" },
      { question_id: "social_scoring", value: "yes" },
      { question_id: "biometric_id", value: "no" },
      { question_id: "automated_individual_impact", value: "yes" },
      { question_id: "gpai", value: "no" },
    ],
    expected: { role: "provider", risk_category: "prohibited", confidence_min: 70 },
  },
  {
    name: "TC04 - AI chatbot (limited risk, transparency obligation)",
    intake: { company_name: "ChatBot SAS", sector: "marketing", company_size: "startup", geography: "eu_only" },
    answers: [
      { question_id: "role_hint", value: "provider" },
      { question_id: "ai_function", value: "recommendation" },
      { question_id: "model_origin", value: "in_house" },
      { question_id: "biometric_id", value: "no" },
      { question_id: "social_scoring", value: "no" },
      { question_id: "automated_individual_impact", value: "no" },
      { question_id: "transparency_disclosure", value: "no" },
      { question_id: "gpai", value: "no" },
    ],
    expected: { role: "provider", risk_category: "limited", confidence_min: 60 },
  },
  {
    name: "TC05 - General-purpose AI model provider (limited risk / GPAI)",
    intake: { company_name: "FoundationAI AG", sector: "other", company_size: "enterprise", geography: "global" },
    answers: [
      { question_id: "role_hint", value: "provider" },
      { question_id: "ai_function", value: "content_generation" },
      { question_id: "model_origin", value: "in_house" },
      { question_id: "gpai", value: "yes" },
      { question_id: "biometric_id", value: "no" },
      { question_id: "social_scoring", value: "no" },
      { question_id: "automated_individual_impact", value: "no" },
    ],
    expected: { role: "provider", risk_category: "limited", confidence_min: 70 },
  },
  {
    name: "TC06 - Internal productivity tool (minimal risk)",
    intake: { company_name: "OfficeOps Ltd", sector: "other", company_size: "sme", geography: "eu_only" },
    answers: [
      { question_id: "role_hint", value: "deployer" },
      { question_id: "ai_function", value: "recommendation" },
      { question_id: "model_origin", value: "third_party_vendor" },
      { question_id: "automated_individual_impact", value: "no" },
      { question_id: "biometric_id", value: "no" },
      { question_id: "social_scoring", value: "no" },
      { question_id: "gpai", value: "no" },
      { question_id: "transparency_disclosure", value: "yes" },
    ],
    expected: { role: "deployer", risk_category: "minimal", confidence_min: 70 },
  },
  {
    name: "TC07 - In-house judicial decision support (high-risk provider)",
    intake: { company_name: "JusticeAI", sector: "judicial", company_size: "large", geography: "eu_only" },
    answers: [
      { question_id: "role_hint", value: "provider" },
      { question_id: "ai_function", value: "decision_support" },
      { question_id: "model_origin", value: "in_house" },
      { question_id: "automated_individual_impact", value: "partial" },
      { question_id: "biometric_id", value: "no" },
      { question_id: "social_scoring", value: "no" },
      { question_id: "gpai", value: "no" },
    ],
    expected: { role: "provider", risk_category: "high", confidence_min: 70 },
  },
  {
    name: "TC08 - Finance sector credit scoring (high-risk, D1 validation)",
    intake: { company_name: "CreditAI BV", sector: "finance", company_size: "large", geography: "eu_only" },
    answers: [
      { question_id: "role_hint", value: "provider" },
      { question_id: "ai_function", value: "automated_decision" },
      { question_id: "model_origin", value: "in_house" },
      { question_id: "automated_individual_impact", value: "yes" },
      { question_id: "biometric_id", value: "no" },
      { question_id: "social_scoring", value: "no" },
      { question_id: "gpai", value: "no" },
    ],
    expected: { role: "provider", risk_category: "high", confidence_min: 70 },
  },
  {
    name: "TC09 - High-risk system with no transparency disclosure (D3 validation)",
    intake: { company_name: "HealthBot SA", sector: "healthcare", company_size: "sme", geography: "eu_only" },
    answers: [
      { question_id: "role_hint", value: "deployer" },
      { question_id: "ai_function", value: "decision_support" },
      { question_id: "model_origin", value: "third_party_vendor" },
      { question_id: "automated_individual_impact", value: "yes" },
      { question_id: "biometric_id", value: "no" },
      { question_id: "social_scoring", value: "no" },
      { question_id: "gpai", value: "no" },
      { question_id: "transparency_disclosure", value: "no" },
    ],
    expected: { role: "deployer", risk_category: "high", confidence_min: 70 },
  },
];

let passed = 0;
let failed = 0;

for (const tc of TEST_CASES) {
  const result = evaluateAssessment(tc.intake, tc.answers);

  const roleOk = result.role === tc.expected.role;
  const riskOk = result.risk_category === tc.expected.risk_category;
  const confOk = result.confidence >= tc.expected.confidence_min;

  if (roleOk && riskOk && confOk) {
    console.log(`✅ PASS: ${tc.name}`);
    console.log(`       Role=${result.role} | Risk=${result.risk_category} | Confidence=${result.confidence}%`);
    passed++;
  } else {
    console.log(`❌ FAIL: ${tc.name}`);
    if (!roleOk) console.log(`       Role: expected=${tc.expected.role} got=${result.role}`);
    if (!riskOk) console.log(`       Risk: expected=${tc.expected.risk_category} got=${result.risk_category}`);
    if (!confOk) console.log(`       Confidence: expected>=${tc.expected.confidence_min} got=${result.confidence}`);
    failed++;
  }
}

console.log(`\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
console.log(`Results: ${passed} passed, ${failed} failed out of ${TEST_CASES.length} tests`);

if (failed > 0) process.exit(1);
