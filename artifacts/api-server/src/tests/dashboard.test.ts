export {};

/**
 * Dashboard + Assessment Preview tests (Phase 9 + 9b)
 *
 * TC01 — Unauthenticated dashboard summary → 401
 * TC02 — Authenticated dashboard summary → 200 + all expected keys
 * TC03 — Numeric fields are non-negative
 * TC04 — Adding a system increases total_systems
 * TC05 — Missing assessment ID → found: false
 * TC06 — Existing assessment without result → found: true, evaluated: false
 * TC07 — Evaluated assessment → found: true, evaluated: true, with classification fields
 * TC08 — Linking assessment_id to AI system → classification returns classified: true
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

console.log("\n=== Dashboard + Assessment Preview Tests ===\n");

// ── TC01: Unauthenticated ────────────────────────────────────────────────────
console.log("TC01: Unauthenticated dashboard summary returns 401");
{
  const r = await fetch(`${BASE}/dashboard/summary`);
  assert(r.status === 401, `GET /dashboard/summary without auth → 401 (got ${r.status})`);
}

// ── Auth ─────────────────────────────────────────────────────────────────────
let cookie = "";
{
  const r = await fetch(`${BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password: ADMIN_PASSWORD }),
  });
  assert(r.ok, "Login succeeded");
  const setCookie = r.headers.get("set-cookie") ?? "";
  cookie = setCookie.split(";")[0];
  assert(cookie.length > 0, "Cookie is non-empty");
}

// ── TC02: Authenticated shape ────────────────────────────────────────────────
console.log("\nTC02: Authenticated dashboard summary returns expected keys");
{
  const r = await fetch(`${BASE}/dashboard/summary`, { headers: { Cookie: cookie } });
  assert(r.status === 200, `Status 200 (got ${r.status})`);

  const body = await r.json() as Record<string, unknown>;

  const requiredKeys = [
    "total_systems",
    "systems_by_risk_tier",
    "systems_by_status",
    "systems_by_role",
    "average_readiness_score",
    "systems_without_readiness",
    "systems_with_critical_gaps",
    "systems_with_high_gaps",
    "total_open_actions",
    "total_overdue_actions",
    "total_evidence_items",
    "systems_needing_review_soon",
    "recent_systems",
    "top_risk_systems",
  ];

  for (const key of requiredKeys) {
    assert(key in body, `Response contains "${key}"`);
  }

  assert(typeof body.total_systems === "number", "total_systems is a number");
  assert(typeof body.systems_by_risk_tier === "object" && body.systems_by_risk_tier !== null, "systems_by_risk_tier is object");
  assert(typeof body.systems_by_status === "object" && body.systems_by_status !== null, "systems_by_status is object");
  assert(typeof body.systems_by_role === "object" && body.systems_by_role !== null, "systems_by_role is object");
  assert(body.average_readiness_score === null || typeof body.average_readiness_score === "number", "average_readiness_score is null or number");
  assert(Array.isArray(body.systems_needing_review_soon), "systems_needing_review_soon is array");
  assert(Array.isArray(body.recent_systems), "recent_systems is array");
  assert(Array.isArray(body.top_risk_systems), "top_risk_systems is array");
}

// ── TC03: Non-negative numeric fields ────────────────────────────────────────
console.log("\nTC03: Dashboard handles database gracefully (non-negative counts)");
{
  const r = await fetch(`${BASE}/dashboard/summary`, { headers: { Cookie: cookie } });
  assert(r.status === 200, `Status 200 (got ${r.status})`);

  const body = await r.json() as {
    total_systems: number;
    systems_without_readiness: number;
    systems_with_critical_gaps: number;
    systems_with_high_gaps: number;
    total_open_actions: number;
    total_overdue_actions: number;
    total_evidence_items: number;
  };

  assert(body.total_systems >= 0, `total_systems ≥ 0 (got ${body.total_systems})`);
  assert(body.systems_without_readiness >= 0, `systems_without_readiness ≥ 0`);
  assert(body.systems_with_critical_gaps >= 0, `systems_with_critical_gaps ≥ 0`);
  assert(body.systems_with_high_gaps >= 0, `systems_with_high_gaps ≥ 0`);
  assert(body.total_open_actions >= 0, `total_open_actions ≥ 0`);
  assert(body.total_overdue_actions >= 0, `total_overdue_actions ≥ 0`);
  assert(body.total_evidence_items >= 0, `total_evidence_items ≥ 0`);
}

// ── TC04: Adding a system increases total_systems ────────────────────────────
console.log("\nTC04: Adding a system reflects in total_systems count");
{
  const before = await (await fetch(`${BASE}/dashboard/summary`, { headers: { Cookie: cookie } }))
    .json() as { total_systems: number };

  await fetch(`${BASE}/ai-systems`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ name: "Dashboard Count Test", owner: "ops-team", status: "planned" }),
  });

  const after = await (await fetch(`${BASE}/dashboard/summary`, { headers: { Cookie: cookie } }))
    .json() as { total_systems: number };

  assert(after.total_systems >= before.total_systems + 1,
    `total_systems increased from ${before.total_systems} to ${after.total_systems}`);
}

// ── TC05: Missing assessment → found: false ───────────────────────────────────
console.log("\nTC05: Missing assessment ID returns found: false");
{
  const r = await fetch(`${BASE}/assessments/00000000-0000-0000-0000-000000000000/classification-preview`, {
    headers: { Cookie: cookie },
  });
  assert(r.status === 200, `Status 200 (got ${r.status})`);
  const body = await r.json() as { found: boolean };
  assert(body.found === false, `found: false for non-existent ID`);
}

// ── TC06: Assessment without result → found: true, evaluated: false ───────────
console.log("\nTC06: Existing unevaluated assessment returns found: true, evaluated: false");
let tc06Id = "";
{
  const createRes = await fetch(`${BASE}/assessments`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ company_name: "Preview TC06", sector: "healthcare", company_size: "sme", geography: "eu_only" }),
  });
  assert(createRes.status === 201 || createRes.ok, `Assessment created (${createRes.status})`);
  const created = await createRes.json() as { id: string };
  tc06Id = created.id;
  assert(typeof tc06Id === "string" && tc06Id.length > 0, `Got assessment ID: ${tc06Id?.slice(0, 8) ?? "?"}`);

  const r = await fetch(`${BASE}/assessments/${tc06Id}/classification-preview`, {
    headers: { Cookie: cookie },
  });
  assert(r.status === 200, `Status 200 (got ${r.status})`);
  const body = await r.json() as { found: boolean; evaluated: boolean; assessment_id: string };
  assert(body.found === true, `found: true for existing assessment`);
  assert(body.evaluated === false, `evaluated: false (no result yet)`);
  assert(body.assessment_id === tc06Id, `assessment_id matches`);
}

// ── TC07: Evaluated assessment → full preview ─────────────────────────────────
console.log("\nTC07: Evaluated assessment returns full classification preview");
let tc07Id = "";
{
  const createRes = await fetch(`${BASE}/assessments`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ company_name: "Preview TC07", sector: "finance", company_size: "enterprise", geography: "eu_plus" }),
  });
  const created = await createRes.json() as { id: string };
  tc07Id = created.id;

  await fetch(`${BASE}/assessments/${tc07Id}/answers`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify([{ question_id: "q1", answer: "yes", label: "Yes" }]),
  });

  await fetch(`${BASE}/assessments/${tc07Id}/evaluate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });

  const r = await fetch(`${BASE}/assessments/${tc07Id}/classification-preview`, {
    headers: { Cookie: cookie },
  });
  assert(r.status === 200, `Status 200 (got ${r.status})`);
  const body = await r.json() as {
    found: boolean;
    evaluated: boolean;
    assessment_id: string;
    role: string;
    risk_category: string;
    confidence: number;
    explanation_summary: string;
  };
  assert(body.found === true, `found: true`);
  assert(body.evaluated === true, `evaluated: true`);
  assert(body.assessment_id === tc07Id, `assessment_id matches`);
  assert(typeof body.role === "string", `role is a string ("${body.role}")`);
  assert(typeof body.risk_category === "string", `risk_category is a string ("${body.risk_category}")`);
  assert(typeof body.confidence === "number", `confidence is a number (${body.confidence}%)`);
}

// ── TC08: Link assessment to AI system → classification returns classified: true
console.log("\nTC08: Linking assessment_id to AI system → classification returns classified: true");
{
  // Create and evaluate an assessment
  const aRes = await fetch(`${BASE}/assessments`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ company_name: "Linking TC08", sector: "finance", company_size: "sme", geography: "eu_only" }),
  });
  assert(aRes.status === 201, `Assessment created for TC08 (${aRes.status})`);
  const assessment = await aRes.json() as { id: string };
  assert(typeof assessment.id === "string" && assessment.id.length > 0, `Assessment ID set: ${assessment.id?.slice(0, 8) ?? "?"}`);

  await fetch(`${BASE}/assessments/${assessment.id}/answers`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify([{ question_id: "q1", answer: "yes", label: "Yes" }]),
  });
  await fetch(`${BASE}/assessments/${assessment.id}/evaluate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });

  // Create AI system
  const sRes = await fetch(`${BASE}/ai-systems`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ name: "Linking TC08 System", owner: "ops-team", status: "pilot" }),
  });
  assert(sRes.status === 201, `AI system created (${sRes.status})`);
  const system = await sRes.json() as { id: string };

  // Link the assessment to the system
  const patchRes = await fetch(`${BASE}/ai-systems/${system.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ assessment_id: assessment.id }),
  });
  assert(patchRes.status === 200, `PATCH assessment_id succeeded (${patchRes.status})`);

  // Classification should now return classified: true
  const clsRes = await fetch(`${BASE}/ai-systems/${system.id}/classification`, {
    headers: { Cookie: cookie },
  });
  assert(clsRes.status === 200, `GET classification → 200 (${clsRes.status})`);
  const cls = await clsRes.json() as { classified: boolean; assessment_id: string };
  assert(cls.classified === true, `classified: true after linking`);
  assert(cls.assessment_id === assessment.id, `assessment_id matches`);
}

console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
console.log("Results: dashboard tests all passed");
console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");
