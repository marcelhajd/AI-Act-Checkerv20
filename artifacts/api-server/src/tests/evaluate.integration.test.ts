/**
 * Integration test: simulates the full "View Results" click flow via HTTP.
 * Verifies: result_id returned, data persisted (confirmed via GET /result),
 * gaps persisted, and multiple clicks produce only one record (upsert).
 *
 * Run with: pnpm --filter @workspace/api-server run test:integration
 * (Requires the API server to be running on localhost:8080)
 */

const BASE = "http://localhost:8080/api";

async function post(path: string, body?: unknown): Promise<Record<string, unknown>> {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json() as Record<string, unknown>;
  if (!res.ok) throw new Error(`POST ${path} → ${res.status}: ${JSON.stringify(json)}`);
  return json;
}

async function get(path: string): Promise<Record<string, unknown>> {
  const res = await fetch(`${BASE}${path}`);
  const json = await res.json() as Record<string, unknown>;
  if (!res.ok) throw new Error(`GET ${path} → ${res.status}: ${JSON.stringify(json)}`);
  return json;
}

let passed = 0;
let failed = 0;

function assert(condition: boolean, msg: string) {
  if (condition) {
    console.log(`  ✅ ${msg}`);
    passed++;
  } else {
    console.log(`  ❌ FAIL: ${msg}`);
    failed++;
  }
}

console.log("=== Integration Tests: View Results → DB Persistence ===\n");

// ── Test 1: Full view-results flow ───────────────────────────────────────────
console.log("Test 1: Click View Results → result persisted (confirmed via GET)");

const created = await post("/assessments", {
  company_name: "IntegTest Ltd",
  sector: "employment",
  company_size: "sme",
  geography: "eu_only",
});
const assessmentId = created.id as string;

await post(`/assessments/${assessmentId}/answers`, [
  { question_id: "role_hint", value: "deployer" },
  { question_id: "ai_function", value: "automated_decision" },
  { question_id: "automated_individual_impact", value: "yes" },
  { question_id: "biometric_id", value: "no" },
  { question_id: "social_scoring", value: "no" },
  { question_id: "gpai", value: "no" },
]);

const evalResult = await post(`/assessments/${assessmentId}/evaluate`);

assert(typeof evalResult.result_id === "string" && (evalResult.result_id as string).length > 0, `response has result_id (${evalResult.result_id})`);
assert(typeof evalResult.role === "string", `response has role (${evalResult.role})`);
assert(typeof evalResult.risk_category === "string", `response has risk_category (${evalResult.risk_category})`);
assert(typeof evalResult.confidence === "number" && evalResult.confidence >= 0 && evalResult.confidence <= 100, `confidence in range (${evalResult.confidence})`);
assert(typeof evalResult.saved_at === "string" && (evalResult.saved_at as string).length > 0, `saved_at is set (${evalResult.saved_at})`);
assert(Array.isArray(evalResult.gaps) && (evalResult.gaps as unknown[]).length > 0, `gaps in response (${(evalResult.gaps as unknown[])?.length})`);

console.log();

// ── Test 2: GET /result confirms DB persistence ───────────────────────────────
console.log("Test 2: GET /result confirms result was persisted to DB");

const fetched = await get(`/assessments/${assessmentId}/result`);

assert(fetched.result_id === evalResult.result_id, `GET result_id matches evaluate (${fetched.result_id})`);
assert(fetched.role === evalResult.role, `GET role matches (${fetched.role})`);
assert(fetched.risk_category === evalResult.risk_category, `GET risk_category matches (${fetched.risk_category})`);
assert(Array.isArray(fetched.persisted_gaps), "GET result includes persisted_gaps");
assert((fetched.persisted_gaps as unknown[])?.length > 0, `persisted_gaps not empty (${(fetched.persisted_gaps as unknown[])?.length})`);

console.log();

// ── Test 3: Multiple clicks → upsert, no duplicates ──────────────────────────
console.log("Test 3: Multiple View Results clicks → single record (upsert)");

const eval2 = await post(`/assessments/${assessmentId}/evaluate`);
const eval3 = await post(`/assessments/${assessmentId}/evaluate`);

assert(eval2.result_id === evalResult.result_id, `2nd click → same result_id (${eval2.result_id})`);
assert(eval3.result_id === evalResult.result_id, `3rd click → same result_id (${eval3.result_id})`);

// GET should still return single record
const fetched2 = await get(`/assessments/${assessmentId}/result`);
assert(fetched2.result_id === evalResult.result_id, "GET still returns original result_id after re-evaluations");

// List endpoint confirms only 1 result per assessment
const list = await get("/assessments") as unknown as Record<string, unknown>[];
const assessmentRows = (list as unknown as Record<string, unknown>[]).filter((r) => r.id === assessmentId);
assert(assessmentRows.length === 1, `list shows exactly 1 row for this assessment (${assessmentRows.length})`);
assert(assessmentRows[0]?.result_id === evalResult.result_id, "list row has the correct result_id");

console.log();
console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
console.log(`Results: ${passed} passed, ${failed} failed`);

if (failed > 0) process.exit(1);
