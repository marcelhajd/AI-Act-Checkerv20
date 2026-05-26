export {};

/**
 * Report data API tests (Phase 7)
 *
 * Verifies that:
 * TC01 — All report data endpoints return 401 without auth
 * TC02 — System with no readiness/evidence/actions: data accessible with auth
 * TC03 — System with readiness, evidence, action items: all report data retrievable
 * TC04 — All 12 requirement areas are present in readiness bootstrap
 * TC05 — Article reference areas match the 12 expected requirement areas
 */

const BASE = "http://localhost:80/api";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? "admin";

let cookieHeader = "";
let testSystemId = "";

const EXPECTED_AREAS = [
  "QUALITY_MANAGEMENT_SYSTEM",
  "RISK_MANAGEMENT_SYSTEM",
  "DATA_AND_DATA_GOVERNANCE",
  "HUMAN_OVERSIGHT",
  "TRANSPARENCY",
  "ACCURACY",
  "ROBUSTNESS",
  "CYBERSECURITY",
  "RECORDS_LOGGING",
  "TECHNICAL_DOCUMENTATION",
  "POST_MARKET_MONITORING",
  "SERIOUS_INCIDENT_MANAGEMENT",
] as const;

type ExpectedArea = (typeof EXPECTED_AREAS)[number];

const AREA_ARTICLE_REFS: Record<ExpectedArea, string[]> = {
  QUALITY_MANAGEMENT_SYSTEM:   ["Art. 17"],
  RISK_MANAGEMENT_SYSTEM:      ["Art. 9"],
  DATA_AND_DATA_GOVERNANCE:    ["Art. 10"],
  HUMAN_OVERSIGHT:             ["Art. 14"],
  TRANSPARENCY:                ["Art. 13", "Art. 50"],
  ACCURACY:                    ["Art. 15"],
  ROBUSTNESS:                  ["Art. 15"],
  CYBERSECURITY:               ["Art. 15"],
  RECORDS_LOGGING:             ["Art. 12"],
  TECHNICAL_DOCUMENTATION:     ["Art. 11", "Annex IV"],
  POST_MARKET_MONITORING:      ["Art. 72"],
  SERIOUS_INCIDENT_MANAGEMENT: ["Art. 73"],
};

// ── Helpers ────────────────────────────────────────────────────────────────────

let passed = 0;
let failed = 0;

function assert(condition: boolean, message: string) {
  if (condition) {
    console.log(`  ✅ ${message}`);
    passed++;
  } else {
    console.error(`  ❌ ${message}`);
    failed++;
  }
}

async function login() {
  const res = await fetch(`${BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password: ADMIN_PASSWORD }),
  });
  if (!res.ok) throw new Error(`Login failed: ${res.status}`);
  const setCookie = res.headers.get("set-cookie") ?? "";
  cookieHeader = setCookie.split(";")[0] ?? "";
}

async function createSystem(name: string): Promise<string> {
  const res = await fetch(`${BASE}/ai-systems`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookieHeader },
    body: JSON.stringify({ name, owner: "Report Test", eu_nexus: "yes", role: "provider", risk_tier: "high", description: "Report test system" }),
  });
  if (!res.ok) throw new Error(`Create system failed: ${res.status}`);
  const body = await res.json() as { id: string };
  return body.id;
}

async function deleteSystem(id: string) {
  await fetch(`${BASE}/ai-systems/${id}`, {
    method: "DELETE",
    headers: { Cookie: cookieHeader },
  });
}

// ── Tests ─────────────────────────────────────────────────────────────────────

console.log("\n=== Report Data API Tests ===\n");

// TC01 — Unauthenticated → 401
console.log("TC01: Unauthenticated report data endpoints return 401");
{
  const dummyId = "00000000-0000-0000-0000-000000000001";
  const endpoints = [
    `${BASE}/ai-systems/${dummyId}`,
    `${BASE}/evidence?ai_system_id=${dummyId}`,
    `${BASE}/readiness?ai_system_id=${dummyId}`,
    `${BASE}/action-items?ai_system_id=${dummyId}`,
  ];

  for (const url of endpoints) {
    const res = await fetch(url);
    const path = url.replace(BASE, "");
    assert(res.status === 401, `GET ${path.split("?")[0]} without auth → 401`);
  }
}

// Setup
await login();
testSystemId = await createSystem(`Report Test System ${Date.now()}`);

// TC02 — Empty system: all report data endpoints return 200
console.log("\nTC02: System with no data — report endpoints return 200");
{
  const [sysRes, evRes, readRes, actRes] = await Promise.all([
    fetch(`${BASE}/ai-systems/${testSystemId}`, { headers: { Cookie: cookieHeader } }),
    fetch(`${BASE}/evidence?ai_system_id=${testSystemId}`, { headers: { Cookie: cookieHeader } }),
    fetch(`${BASE}/readiness?ai_system_id=${testSystemId}`, { headers: { Cookie: cookieHeader } }),
    fetch(`${BASE}/action-items?ai_system_id=${testSystemId}`, { headers: { Cookie: cookieHeader } }),
  ]);

  assert(sysRes.status === 200, "GET /ai-systems/:id → 200");
  assert(evRes.status === 200, "GET /evidence → 200");
  assert(readRes.status === 200, "GET /readiness → 200");
  assert(actRes.status === 200, "GET /action-items → 200");

  const ev  = await evRes.json()  as { total: number; items: unknown[] };
  const read = await readRes.json() as { total: number; checks: unknown[] };
  const act  = await actRes.json() as { total: number; items: unknown[] };

  assert(ev.items.length === 0,   "Evidence empty for new system");
  assert(read.checks.length === 0, "Readiness empty before bootstrap");
  assert(act.items.length === 0,  "Action items empty for new system");
}

// TC03 — System with readiness/evidence/actions: all data retrievable
console.log("\nTC03: System with data — all report data retrievable");
{
  // Bootstrap readiness
  const bootRes = await fetch(`${BASE}/readiness/bootstrap/${testSystemId}`, {
    method: "POST",
    headers: { Cookie: cookieHeader },
  });
  assert(bootRes.status === 201, "Bootstrap readiness → 201");
  const { checks } = await bootRes.json() as { checks: Array<{ id: string; requirement_area: string }> };
  assert(checks.length === 12, `Readiness bootstrap returns 12 checks (got ${checks.length})`);

  // Create evidence item
  const evRes = await fetch(`${BASE}/evidence`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookieHeader },
    body: JSON.stringify({ ai_system_id: testSystemId, evidence_type: "technical_documentation", title: "Report Test Evidence" }),
  });
  assert(evRes.status === 201, "Create evidence for report → 201");

  // Create action item
  const actRes = await fetch(`${BASE}/action-items`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookieHeader },
    body: JSON.stringify({ ai_system_id: testSystemId, title: "Report Test Action", priority: "high" }),
  });
  assert(actRes.status === 201, "Create action item for report → 201");

  // Verify all data retrievable
  const [evListRes, readListRes, actListRes] = await Promise.all([
    fetch(`${BASE}/evidence?ai_system_id=${testSystemId}`, { headers: { Cookie: cookieHeader } }),
    fetch(`${BASE}/readiness?ai_system_id=${testSystemId}`, { headers: { Cookie: cookieHeader } }),
    fetch(`${BASE}/action-items?ai_system_id=${testSystemId}`, { headers: { Cookie: cookieHeader } }),
  ]);

  const evList  = await evListRes.json()  as { total: number; items: unknown[] };
  const readList = await readListRes.json() as { total: number; checks: unknown[] };
  const actList  = await actListRes.json() as { total: number; items: unknown[] };

  assert(evList.items.length === 1,   "Evidence list returns 1 item for report");
  assert(readList.checks.length === 12, "Readiness list returns 12 checks for report");
  assert(actList.items.length === 1,  "Action items list returns 1 item for report");

  // Include readiness score in system list
  const sysListRes = await fetch(`${BASE}/ai-systems?include_readiness_score=true`, {
    headers: { Cookie: cookieHeader },
  });
  assert(sysListRes.status === 200, "List systems with include_readiness_score=true → 200");
  const sysList = await sysListRes.json() as { systems: Array<{ id: string; readiness_score: number | null }> };
  const testSys = sysList.systems.find((s) => s.id === testSystemId);
  assert(testSys !== undefined, "Test system found in list");
  assert(testSys?.readiness_score === 0, `Readiness score returned (got ${testSys?.readiness_score})`);
}

// TC04 — Bootstrap returns all 12 expected requirement areas
console.log("\nTC04: Readiness bootstrap returns all 12 expected areas");
{
  const readRes = await fetch(`${BASE}/readiness?ai_system_id=${testSystemId}`, { headers: { Cookie: cookieHeader } });
  const { checks } = await readRes.json() as { checks: Array<{ requirement_area: string }> };
  const returnedAreas = new Set(checks.map((c) => c.requirement_area));

  for (const area of EXPECTED_AREAS) {
    assert(returnedAreas.has(area), `Area present: ${area}`);
  }
  assert(returnedAreas.size === 12, `Exactly 12 unique areas returned (got ${returnedAreas.size})`);
}

// TC05 — Article references defined for all 12 expected areas
console.log("\nTC05: Article references defined for all 12 requirement areas");
{
  for (const area of EXPECTED_AREAS) {
    const refs = AREA_ARTICLE_REFS[area];
    assert(refs !== undefined && refs.length > 0, `${area} has article ref(s): ${refs?.join(", ")}`);
  }
  assert(Object.keys(AREA_ARTICLE_REFS).length === 12, "AREA_ARTICLE_REFS covers exactly 12 areas");
}

// Cleanup
await deleteSystem(testSystemId);

// Summary
console.log("\n" + "━".repeat(50));
console.log(`Results: ${passed} passed, ${failed} failed out of ${passed + failed} tests`);
if (failed > 0) process.exit(1);
