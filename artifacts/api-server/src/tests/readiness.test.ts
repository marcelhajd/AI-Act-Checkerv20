/**
 * Readiness API tests
 *
 * Requires ADMIN_PASSWORD environment variable and a running API server.
 */

export {}; // TypeScript module

const BASE = "http://localhost:80/api";

let pass = 0;
let fail = 0;

function assert(condition: boolean, label: string, detail = ""): void {
  if (condition) {
    console.log(`  ✅ ${label}`);
    pass++;
  } else {
    console.error(`  ❌ FAIL: ${label}${detail ? " — " + detail : ""}`);
    fail++;
  }
}

async function req<T = unknown>(
  method: string,
  path: string,
  options: { body?: unknown; cookie?: string } = {},
): Promise<{ status: number; data: T }> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (options.cookie) headers["Cookie"] = options.cookie;
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  let data: T;
  try {
    data = res.status === 204 ? (undefined as T) : ((await res.json()) as T);
  } catch {
    data = undefined as T;
  }
  return { status: res.status, data };
}

async function login(): Promise<string> {
  const password = process.env["ADMIN_PASSWORD"];
  if (!password) { console.error("ADMIN_PASSWORD not set"); process.exit(1); }
  const res = await fetch(`${BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password }),
  });
  if (!res.ok) { console.error(`Login failed: ${res.status}`); process.exit(1); }
  return (res.headers.get("set-cookie") ?? "").split(";")[0] ?? "";
}

async function createTestSystem(cookie: string): Promise<string> {
  const res = await fetch(`${BASE}/ai-systems`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ name: `Readiness Test System ${Date.now()}`, role: "provider", risk_tier: "high" }),
  });
  const data = await res.json() as Record<string, unknown>;
  return data.id as string;
}

async function deleteTestSystem(id: string, cookie: string): Promise<void> {
  await fetch(`${BASE}/ai-systems/${id}`, { method: "DELETE", headers: { Cookie: cookie } });
}

// ─────────────────────────────────────────────────────────────────────────────
console.log("\n=== Readiness API Tests ===\n");

const authCookie = await login();
const systemId = await createTestSystem(authCookie);

// ── TC01: Unauthenticated returns 401 ─────────────────────────────────────────
console.log("TC01: Unauthenticated routes return 401");
const { status: u1 } = await req("GET", `/readiness?ai_system_id=${systemId}`);
assert(u1 === 401, "GET /readiness without auth → 401");
const { status: u2 } = await req("POST", `/readiness/bootstrap/${systemId}`);
assert(u2 === 401, "POST /readiness/bootstrap without auth → 401");

// ── TC02: Bootstrap creates 12 rows ───────────────────────────────────────────
console.log("\nTC02: Bootstrap creates 12 rows");
const { status: s2, data: d2 } = await req<{ total: number; checks: Record<string, unknown>[] }>(
  "POST", `/readiness/bootstrap/${systemId}`, { cookie: authCookie }
);
assert(s2 === 201, "status 201");
assert(d2.total === 12, `total is 12 (got ${d2.total})`);
assert(Array.isArray(d2.checks) && d2.checks.length === 12, "checks array has 12 items");

const allAreas = d2.checks.map((c) => c.requirement_area as string);
const expectedAreas = [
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
];
assert(
  expectedAreas.every((a) => allAreas.includes(a)),
  "all 12 expected areas present",
);
assert(
  d2.checks.every((c) => c.maturity_level === "L1_NOT_DOCUMENTED_NOT_IMPLEMENTED"),
  "all checks default to L1",
);
assert(
  d2.checks.every((c) => c.priority === "medium"),
  "all checks default to medium priority",
);

// ── TC03: Bootstrap is idempotent ─────────────────────────────────────────────
console.log("\nTC03: Bootstrap is idempotent");
const { status: s3, data: d3 } = await req<{ total: number; checks: unknown[] }>(
  "POST", `/readiness/bootstrap/${systemId}`, { cookie: authCookie }
);
assert(s3 === 201, "second bootstrap returns 201");
assert(d3.total === 12, `still 12 rows after second bootstrap (got ${d3.total})`);

// Third call for good measure
const { data: d3b } = await req<{ total: number }>(
  "POST", `/readiness/bootstrap/${systemId}`, { cookie: authCookie }
);
assert(d3b.total === 12, "third bootstrap also 12 rows (no duplicates)");

// ── TC04: GET /readiness?ai_system_id= ────────────────────────────────────────
console.log("\nTC04: List readiness checks by ai_system_id");
const { status: s4, data: d4 } = await req<{ total: number; checks: Record<string, unknown>[] }>(
  "GET", `/readiness?ai_system_id=${systemId}`, { cookie: authCookie }
);
assert(s4 === 200, "status 200");
assert(d4.total === 12, "total is 12");
assert(Array.isArray(d4.checks) && d4.checks.length === 12, "checks array has 12 items");

// ── TC05: GET without ai_system_id → 400 ─────────────────────────────────────
console.log("\nTC05: List without ai_system_id → 400");
const { status: s5 } = await req("GET", "/readiness", { cookie: authCookie });
assert(s5 === 400, "missing param → 400");

// ── TC06: PATCH — update maturity_level and priority ─────────────────────────
console.log("\nTC06: PATCH update readiness check");
const checkId = d4.checks[0]!.id as string;
const { status: s6, data: d6 } = await req<Record<string, unknown>>(
  "PATCH", `/readiness/${checkId}`,
  {
    body: {
      maturity_level: "L4_DOCUMENTED_IMPLEMENTATION_IN_PROGRESS",
      perceived_difficulty: "high",
      evidence_status: "partial",
      priority: "high",
      gap_description: "In progress — documentation started",
      recommended_action: "Complete technical documentation by Q3",
      owner: "Engineering Team",
      target_date: "2026-09-30",
    },
    cookie: authCookie,
  }
);
assert(s6 === 200, "status 200");
assert(d6.maturity_level === "L4_DOCUMENTED_IMPLEMENTATION_IN_PROGRESS", "maturity_level updated");
assert(d6.perceived_difficulty === "high", "perceived_difficulty updated");
assert(d6.evidence_status === "partial", "evidence_status updated");
assert(d6.priority === "high", "priority updated");
assert(d6.owner === "Engineering Team", "owner updated");
assert(d6.target_date === "2026-09-30", "target_date updated");
assert(d6.requirement_area === d4.checks[0]!.requirement_area, "requirement_area unchanged");

// ── TC07: PATCH — invalid enum values return 400 ──────────────────────────────
console.log("\nTC07: PATCH invalid enum values → 400");
const { status: e1 } = await req("PATCH", `/readiness/${checkId}`, {
  body: { maturity_level: "L7_DOESNT_EXIST" },
  cookie: authCookie,
});
assert(e1 === 400, "invalid maturity_level → 400");

const { status: e2 } = await req("PATCH", `/readiness/${checkId}`, {
  body: { priority: "urgent" },
  cookie: authCookie,
});
assert(e2 === 400, "invalid priority → 400");

const { status: e3 } = await req("PATCH", `/readiness/${checkId}`, {
  body: { evidence_status: "unknown" },
  cookie: authCookie,
});
assert(e3 === 400, "invalid evidence_status → 400");

const { status: e4 } = await req("PATCH", `/readiness/${checkId}`, {
  body: { perceived_difficulty: "extreme" },
  cookie: authCookie,
});
assert(e4 === 400, "invalid perceived_difficulty → 400");

// ── TC08: PATCH — 404 for unknown ID ─────────────────────────────────────────
console.log("\nTC08: PATCH unknown ID → 404");
const { status: s8 } = await req("PATCH", "/readiness/does-not-exist", {
  body: { maturity_level: "L5_DOCUMENTED_IMPLEMENTED" },
  cookie: authCookie,
});
assert(s8 === 404, "unknown id → 404");

// ── TC09: PATCH — null clears optional fields ─────────────────────────────────
console.log("\nTC09: PATCH — null clears target_date and perceived_difficulty");
const { status: s9, data: d9 } = await req<Record<string, unknown>>(
  "PATCH", `/readiness/${checkId}`,
  { body: { target_date: null, perceived_difficulty: null }, cookie: authCookie }
);
assert(s9 === 200, "status 200");
assert(d9.target_date === null, "target_date cleared to null");
assert(d9.perceived_difficulty === null, "perceived_difficulty cleared to null");

// ── TC10: DELETE readiness check ──────────────────────────────────────────────
console.log("\nTC10: Delete readiness check");
const lastCheckId = d4.checks[11]!.id as string;
const { status: s10 } = await req("DELETE", `/readiness/${lastCheckId}`, { cookie: authCookie });
assert(s10 === 204, "status 204");

const { data: afterDelete } = await req<{ total: number }>(
  "GET", `/readiness?ai_system_id=${systemId}`, { cookie: authCookie }
);
assert(afterDelete.total === 11, "11 checks remain after delete");

// ── TC11: Re-bootstrap fills the deleted area back ────────────────────────────
console.log("\nTC11: Re-bootstrap fills missing area");
const { data: d11 } = await req<{ total: number }>(
  "POST", `/readiness/bootstrap/${systemId}`, { cookie: authCookie }
);
assert(d11.total === 12, "12 checks restored after re-bootstrap");

// ── TC12: AI system cascade delete removes readiness checks ──────────────────
console.log("\nTC12: Cascade delete — AI system removal removes readiness checks");
const cascadeId = await createTestSystem(authCookie);
await req("POST", `/readiness/bootstrap/${cascadeId}`, { cookie: authCookie });
const { data: beforeDel } = await req<{ total: number }>(
  "GET", `/readiness?ai_system_id=${cascadeId}`, { cookie: authCookie }
);
assert(beforeDel.total === 12, "12 checks before cascade delete");
await deleteTestSystem(cascadeId, authCookie);
const { data: afterDel } = await req<{ total: number }>(
  "GET", `/readiness?ai_system_id=${cascadeId}`, { cookie: authCookie }
);
assert(afterDel.total === 0, "0 checks after AI system deletion");

// Cleanup
await deleteTestSystem(systemId, authCookie);

// ─────────────────────────────────────────────────────────────────────────────
console.log("\n" + "━".repeat(50));
console.log(`Results: ${pass} passed, ${fail} failed out of ${pass + fail} tests`);
if (fail > 0) process.exit(1);
