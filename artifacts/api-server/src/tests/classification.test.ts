export {};

/**
 * Classification endpoint tests (Phase 8)
 *
 * TC01 — Unauthenticated classification endpoint returns 401
 * TC02 — System without linked assessment returns classified: false
 * TC03 — System with linked assessment but no evaluated result returns classified: false
 * TC04 — System with a fully evaluated assessment returns classified: true with full data
 * TC05 — Invalid system ID returns 404
 */

const BASE = "http://localhost:80/api";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? "admin";

function assert(condition: boolean, message: string): void {
  if (condition) {
    console.log(`  ✅ ${message}`);
  } else {
    console.error(`  ❌ ${message}`);
    process.exitCode = 1;
  }
}

let cookieHeader = "";
let systemId = "";
let assessmentId = "";

console.log("\n=== Classification Endpoint Tests ===\n");

// ── TC01: Unauthenticated ───────────────────────────────────────────────────
console.log("TC01: Unauthenticated classification endpoint returns 401");
{
  const res = await fetch(`${BASE}/ai-systems/00000000-0000-0000-0000-000000000001/classification`);
  assert(res.status === 401, "GET /ai-systems/:id/classification without auth → 401");
}

// ── Auth ───────────────────────────────────────────────────────────────────
{
  const loginRes = await fetch(`${BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password: ADMIN_PASSWORD }),
  });
  assert(loginRes.ok, "Login succeeded");
  const setCookie = loginRes.headers.get("set-cookie") ?? "";
  cookieHeader = setCookie.split(";")[0];
}

// ── Create a system (no assessment_id) ────────────────────────────────────
{
  const sysRes = await fetch(`${BASE}/ai-systems`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookieHeader },
    body: JSON.stringify({ name: "Classification Test System", owner: "Legal Team" }),
  });
  assert(sysRes.status === 201, "AI system created → 201");
  const sys = await sysRes.json() as { id: string };
  systemId = sys.id;
}

// ── TC02: System without assessment_id → classified: false ────────────────
console.log("\nTC02: System without linked assessment returns classified: false");
{
  const res = await fetch(`${BASE}/ai-systems/${systemId}/classification`, {
    headers: { Cookie: cookieHeader },
  });
  assert(res.status === 200, "classification without assessment_id → 200");
  const data = await res.json() as { classified: boolean; assessment_id: string | null; ai_system_id: string };
  assert(data.classified === false, "classified: false");
  assert(data.assessment_id === null, "assessment_id: null");
  assert(data.ai_system_id === systemId, "ai_system_id matches");
}

// ── TC05: Invalid system ID → 404 ─────────────────────────────────────────
console.log("\nTC05: Invalid system ID returns 404");
{
  const res = await fetch(`${BASE}/ai-systems/00000000-0000-0000-0000-000000000001/classification`, {
    headers: { Cookie: cookieHeader },
  });
  assert(res.status === 404, "unknown system ID → 404");
}

// ── Create assessment, link to system ─────────────────────────────────────
{
  const assessRes = await fetch(`${BASE}/assessments`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ company_name: "Test Corp", sector: "healthcare", company_size: "sme", geography: "eu_only" }),
  });
  assert(assessRes.status === 201, "Assessment created → 201");
  const assess = await assessRes.json() as { id: string };
  assessmentId = assess.id;

  const patchRes = await fetch(`${BASE}/ai-systems/${systemId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: cookieHeader },
    body: JSON.stringify({ assessment_id: assessmentId }),
  });
  assert(patchRes.ok, "Linked assessment_id to system");
}

// ── TC03: assessment_id set but no result row ──────────────────────────────
console.log("\nTC03: System with assessment_id but no evaluated result returns classified: false");
{
  const res = await fetch(`${BASE}/ai-systems/${systemId}/classification`, {
    headers: { Cookie: cookieHeader },
  });
  assert(res.status === 200, "classification with unevaluated assessment → 200");
  const data = await res.json() as { classified: boolean; assessment_id: string };
  assert(data.classified === false, "classified: false (no result row)");
  assert(data.assessment_id === assessmentId, "assessment_id returned");
}

// ── Evaluate assessment to create result row ───────────────────────────────
{
  await fetch(`${BASE}/assessments/${assessmentId}/answers`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify([
      { question_id: "q_deploys_ai", value: "yes" },
      { question_id: "q_sector", value: "healthcare" },
      { question_id: "q_biometric", value: "no" },
      { question_id: "q_high_risk_annex3", value: "no" },
    ]),
  });

  const evalRes = await fetch(`${BASE}/assessments/${assessmentId}/evaluate`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookieHeader },
  });
  assert(evalRes.ok, "Assessment evaluated successfully");
}

// ── TC04: Full classification result ──────────────────────────────────────
console.log("\nTC04: System with fully evaluated assessment returns classified: true");
{
  const res = await fetch(`${BASE}/ai-systems/${systemId}/classification`, {
    headers: { Cookie: cookieHeader },
  });
  assert(res.status === 200, "classification with result → 200");

  type ClassificationResult = {
    classified: boolean;
    ai_system_id: string;
    assessment_id: string;
    result_id: string;
    role: string;
    risk_category: string;
    confidence: number;
    explanation_summary: string;
    readiness_scores: {
      implementation_readiness_pct: number;
      evidence_completeness_pct: number;
      ownership_coverage_pct: number;
    };
    triggered_rules: Array<{ rule_id: string; description: string; article_ref: string; outcome: string }>;
    gaps: Array<{ control_id: string; title: string; priority: string; legal_basis_stub: string; status: string }>;
    saved_at: string;
    updated_at: string;
  };

  const data = await res.json() as ClassificationResult;

  assert(data.classified === true, "classified: true");
  assert(data.ai_system_id === systemId, "ai_system_id matches");
  assert(data.assessment_id === assessmentId, "assessment_id matches");
  assert(typeof data.result_id === "string" && data.result_id.length > 0, "result_id present");
  assert(typeof data.role === "string" && data.role.length > 0, "role returned");
  assert(typeof data.risk_category === "string" && data.risk_category.length > 0, "risk_category returned");
  assert(typeof data.confidence === "number", "confidence returned as number");
  assert(typeof data.explanation_summary === "string", "explanation_summary returned");
  assert(typeof data.readiness_scores === "object", "readiness_scores returned");
  assert(typeof data.readiness_scores.implementation_readiness_pct === "number", "implementation_readiness_pct returned");
  assert(typeof data.readiness_scores.evidence_completeness_pct === "number", "evidence_completeness_pct returned");
  assert(typeof data.readiness_scores.ownership_coverage_pct === "number", "ownership_coverage_pct returned");
  assert(Array.isArray(data.triggered_rules), "triggered_rules is array");
  assert(Array.isArray(data.gaps), "gaps is array");
  assert(typeof data.saved_at === "string", "saved_at returned");
  assert(typeof data.updated_at === "string", "updated_at returned");

  if (data.triggered_rules.length > 0) {
    const rule = data.triggered_rules[0];
    assert(typeof rule.rule_id === "string", "triggered_rule.rule_id is string");
    assert(typeof rule.description === "string", "triggered_rule.description is string");
    assert(typeof rule.article_ref === "string", "triggered_rule.article_ref is string");
    assert(typeof rule.outcome === "string", "triggered_rule.outcome is string");
  } else {
    console.log("  ℹ️  No triggered rules — shapes not verified (expected for minimal-risk inputs)");
  }

  if (data.gaps.length > 0) {
    const gap = data.gaps[0];
    assert(typeof gap.control_id === "string", "gap.control_id is string");
    assert(typeof gap.title === "string", "gap.title is string");
    assert(typeof gap.priority === "string", "gap.priority is string");
    assert(typeof gap.legal_basis_stub === "string", "gap.legal_basis_stub is string");
    assert(typeof gap.status === "string", "gap.status is string");
  } else {
    console.log("  ℹ️  No gaps — shapes not verified (minimal-risk system may have no gaps)");
  }
}

console.log("\n" + "━".repeat(50));
const exitCode = process.exitCode ?? 0;
console.log(`\nResults: classification tests ${exitCode === 0 ? "all passed" : "FAILED"}\n`);
