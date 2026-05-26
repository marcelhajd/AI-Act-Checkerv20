export {};

/**
 * Phase 10 hardening tests
 *
 * TC01 — GET /assessments/recent without auth → 401
 * TC02 — GET /assessments/recent with auth → 200 + array
 * TC03 — GET /assessments/recent returns assessments with expected fields
 * TC04 — GET /assessments/:id/classification-preview without auth → 401
 * TC05 — GET /assessments/:id/classification-preview with auth → 200
 * TC06 — PATCH /ai-systems/:id with non-existent assessment_id → 400
 * TC07 — PATCH /ai-systems/:id with existing assessment_id → 200
 * TC08 — PATCH /ai-systems/:id with null assessment_id → 200 (unlink allowed)
 * TC09 — Dashboard summary still works after Phase 10 changes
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

console.log("\n=== Phase 10 Hardening Tests ===\n");

// ── Auth setup ────────────────────────────────────────────────────────────────
let cookie = "";
{
  const r = await fetch(`${BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password: ADMIN_PASSWORD }),
  });
  assert(r.ok, `Login succeeded (${r.status})`);
  const setCookie = r.headers.get("set-cookie") ?? "";
  cookie = setCookie.split(";")[0];
  assert(cookie.length > 0, "Cookie is non-empty");
}

// ── TC01: GET /assessments/recent without auth → 401 ────────────────────────
console.log("\nTC01: GET /assessments/recent without auth → 401");
{
  const r = await fetch(`${BASE}/assessments/recent`);
  assert(r.status === 401, `Status 401 (got ${r.status})`);
}

// ── TC02: GET /assessments/recent with auth → 200 + array ────────────────────
console.log("\nTC02: GET /assessments/recent with auth → 200");
{
  const r = await fetch(`${BASE}/assessments/recent`, { headers: { Cookie: cookie } });
  assert(r.status === 200, `Status 200 (got ${r.status})`);
  const body = await r.json() as unknown[];
  assert(Array.isArray(body), "Response is an array");
}

// ── TC03: GET /assessments/recent returns expected fields ─────────────────────
console.log("\nTC03: GET /assessments/recent returns assessments with expected fields");
{
  // Create an assessment so there is at least one to return
  const createRes = await fetch(`${BASE}/assessments`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ company_name: "Phase10 TC03", sector: "finance", company_size: "sme", geography: "eu_only" }),
  });
  assert(createRes.status === 201, `Assessment created (${createRes.status})`);

  const r = await fetch(`${BASE}/assessments/recent`, { headers: { Cookie: cookie } });
  const rows = await r.json() as Record<string, unknown>[];
  assert(rows.length > 0, `At least one row returned (got ${rows.length})`);

  const row = rows[0];
  assert("assessment_id" in row, "Row has assessment_id");
  assert("company_name" in row, "Row has company_name");
  assert("sector" in row, "Row has sector");
  assert("company_size" in row, "Row has company_size");
  assert("created_at" in row, "Row has created_at");
  assert("evaluated" in row, "Row has evaluated");
  assert(typeof row["evaluated"] === "boolean", "evaluated is boolean");
}

// ── TC04: GET /assessments/:id/classification-preview without auth → 401 ──────
console.log("\nTC04: GET /assessments/:id/classification-preview without auth → 401");
{
  const r = await fetch(`${BASE}/assessments/00000000-0000-0000-0000-000000000000/classification-preview`);
  assert(r.status === 401, `Status 401 (got ${r.status})`);
}

// ── TC05: GET /assessments/:id/classification-preview with auth → 200 ─────────
console.log("\nTC05: GET /assessments/:id/classification-preview with auth → 200");
{
  const createRes = await fetch(`${BASE}/assessments`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ company_name: "Phase10 TC05", sector: "healthcare", company_size: "startup", geography: "eu_only" }),
  });
  const created = await createRes.json() as { id: string };

  const r = await fetch(`${BASE}/assessments/${created.id}/classification-preview`, {
    headers: { Cookie: cookie },
  });
  assert(r.status === 200, `Status 200 (got ${r.status})`);
  const body = await r.json() as { found: boolean; evaluated: boolean };
  assert(body.found === true, "found: true for real assessment");
  assert(body.evaluated === false, "evaluated: false (no result yet)");
}

// ── TC06: PATCH /ai-systems/:id with non-existent assessment_id → 400 ─────────
console.log("\nTC06: PATCH ai-systems with non-existent assessment_id → 400");
{
  // Create an AI system to patch
  const sRes = await fetch(`${BASE}/ai-systems`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ name: "Phase10 TC06 System", owner: "ops", status: "planned" }),
  });
  assert(sRes.status === 201, `AI system created (${sRes.status})`);
  const system = await sRes.json() as { id: string };

  // Attempt to link a non-existent assessment
  const patchRes = await fetch(`${BASE}/ai-systems/${system.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ assessment_id: "00000000-0000-0000-0000-000000000000" }),
  });
  assert(patchRes.status === 400, `Status 400 for non-existent assessment (got ${patchRes.status})`);
  const body = await patchRes.json() as { error: string };
  assert(typeof body.error === "string" && body.error.length > 0, `Error message returned: "${body.error}"`);
}

// ── TC07: PATCH /ai-systems/:id with existing assessment_id → 200 ─────────────
console.log("\nTC07: PATCH ai-systems with existing assessment_id → 200");
{
  // Create assessment
  const aRes = await fetch(`${BASE}/assessments`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ company_name: "Phase10 TC07", sector: "education", company_size: "startup", geography: "eu_only" }),
  });
  assert(aRes.status === 201, `Assessment created (${aRes.status})`);
  const assessment = await aRes.json() as { id: string };

  // Create AI system
  const sRes = await fetch(`${BASE}/ai-systems`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ name: "Phase10 TC07 System", owner: "ops", status: "planned" }),
  });
  const system = await sRes.json() as { id: string };

  // Link — should succeed
  const patchRes = await fetch(`${BASE}/ai-systems/${system.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ assessment_id: assessment.id }),
  });
  assert(patchRes.status === 200, `Status 200 for valid assessment_id (got ${patchRes.status})`);
  const updated = await patchRes.json() as { assessment_id: string };
  assert(updated.assessment_id === assessment.id, "assessment_id persisted on system");
}

// ── TC08: PATCH with null assessment_id → 200 (unlink) ────────────────────────
console.log("\nTC08: PATCH ai-systems with null assessment_id (unlink) → 200");
{
  // Create AI system with an existing assessment linked
  const aRes = await fetch(`${BASE}/assessments`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ company_name: "Phase10 TC08", sector: "marketing", company_size: "enterprise", geography: "global" }),
  });
  const assessment = await aRes.json() as { id: string };

  const sRes = await fetch(`${BASE}/ai-systems`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ name: "Phase10 TC08 System", owner: "ops", status: "planned", assessment_id: assessment.id }),
  });
  const system = await sRes.json() as { id: string; assessment_id: string };
  assert(system.assessment_id === assessment.id, "System created with assessment_id");

  // Unlink
  const patchRes = await fetch(`${BASE}/ai-systems/${system.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ assessment_id: null }),
  });
  assert(patchRes.status === 200, `Status 200 for null assessment_id (got ${patchRes.status})`);
  const updated = await patchRes.json() as { assessment_id: string | null };
  assert(updated.assessment_id === null, "assessment_id is null after unlink");
}

// ── TC09: Dashboard summary still works ───────────────────────────────────────
console.log("\nTC09: Dashboard summary still works after Phase 10 changes");
{
  const r = await fetch(`${BASE}/dashboard/summary`, { headers: { Cookie: cookie } });
  assert(r.status === 200, `Status 200 (got ${r.status})`);
  const body = await r.json() as { total_systems: number };
  assert(typeof body.total_systems === "number" && body.total_systems >= 0, `total_systems is a non-negative number (${body.total_systems})`);
}

console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
console.log("Results: Phase 10 hardening tests complete");
console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");
