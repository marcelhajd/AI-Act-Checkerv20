/**
 * AI Systems repository + HTTP API tests
 *
 * Runs entirely in-process via the live server at localhost:80/api.
 * Start the API server workflow before running these tests.
 * Requires ADMIN_PASSWORD environment variable (same value as the server uses).
 */

export {}; // Make this a TypeScript module to avoid global scope conflicts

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

// ── Login helper ──────────────────────────────────────────────────────────────
async function login(): Promise<string> {
  const password = process.env["ADMIN_PASSWORD"];
  if (!password) {
    console.error("ADMIN_PASSWORD not set — cannot authenticate for AI Systems tests.");
    process.exit(1);
  }
  const res = await fetch(`${BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password }),
  });
  if (!res.ok) {
    console.error(`Login failed: ${res.status}`);
    process.exit(1);
  }
  const cookieHeader = res.headers.get("set-cookie") ?? "";
  return cookieHeader.split(";")[0] ?? "";
}

// ─────────────────────────────────────────────────────────────────────────────
// Test suite
// ─────────────────────────────────────────────────────────────────────────────

console.log("\n=== AI Systems API Tests ===\n");

// Authenticate once before all tests
const authCookie = await login();

// ── TC01: POST /ai-systems — create ──────────────────────────────────────────
console.log("TC01: Create AI system");
const { status: s1, data: d1 } = await req<Record<string, unknown>>("POST", "/ai-systems", {
  body: {
    name: "Customer Scoring Engine",
    owner: "Risk Team",
    description: "ML model scoring creditworthiness",
    status: "in_production",
    eu_nexus: "yes",
    role: "provider",
    risk_tier: "high",
    legal_basis: "Article 9 Annex III §5(b)",
    obligations_assessed: true,
    obligations_note: "Technical documentation complete",
    next_review: "2026-12-01",
    review_trigger: "Significant change in training data",
  },
  cookie: authCookie,
});
assert(s1 === 201, "status 201");
assert(typeof d1.id === "string" && (d1.id as string).length > 0, "has id");
assert(d1.name === "Customer Scoring Engine", "name matches");
assert(d1.owner === "Risk Team", "owner matches");
assert(d1.status === "in_production", "status matches");
assert(d1.eu_nexus === "yes", "eu_nexus matches");
assert(d1.role === "provider", "role matches");
assert(d1.risk_tier === "high", "risk_tier matches");
assert(d1.obligations_assessed === true, "obligations_assessed matches");
assert(d1.next_review === "2026-12-01", "next_review matches");
assert(typeof d1.created_at === "string" && (d1.created_at as string).length > 0, "has created_at");

const systemId = d1.id as string;

// ── TC02: POST validation — missing name ──────────────────────────────────────
console.log("\nTC02: Validation — missing name");
const { status: s2 } = await req("POST", "/ai-systems", { body: { owner: "Team A" }, cookie: authCookie });
assert(s2 === 400, "rejects missing name with 400");

// ── TC03: POST validation — invalid status ────────────────────────────────────
console.log("\nTC03: Validation — invalid status");
const { status: s3 } = await req("POST", "/ai-systems", { body: { name: "X", status: "flying" }, cookie: authCookie });
assert(s3 === 400, "rejects invalid status with 400");

// ── TC04: GET /ai-systems — list ──────────────────────────────────────────────
console.log("\nTC04: List AI systems");
const { status: s4, data: d4 } = await req<{ total: number; systems: unknown[] }>("GET", "/ai-systems", { cookie: authCookie });
assert(s4 === 200, "status 200");
assert(typeof d4.total === "number" && d4.total >= 1, `total >= 1 (got ${d4.total})`);
assert(Array.isArray(d4.systems), "systems is an array");
assert(d4.systems.length >= 1, "at least one system returned");

// ── TC05: GET /ai-systems with filter ────────────────────────────────────────
console.log("\nTC05: List with status filter");
const { status: s5, data: d5 } = await req<{ total: number; systems: Record<string, unknown>[] }>(
  "GET", "/ai-systems?status=in_production", { cookie: authCookie },
);
assert(s5 === 200, "status 200");
assert(d5.systems.every((s) => s.status === "in_production"), "all results have status=in_production");

// ── TC06: GET /ai-systems/:id — fetch one ────────────────────────────────────
console.log("\nTC06: Get AI system by ID");
const { status: s6, data: d6 } = await req<Record<string, unknown>>("GET", `/ai-systems/${systemId}`, { cookie: authCookie });
assert(s6 === 200, "status 200");
assert(d6.id === systemId, "id matches");
assert(d6.name === "Customer Scoring Engine", "name matches");

// ── TC07: GET /ai-systems/:id — 404 for unknown ──────────────────────────────
console.log("\nTC07: 404 for unknown ID");
const { status: s7 } = await req("GET", "/ai-systems/does-not-exist-xyz", { cookie: authCookie });
assert(s7 === 404, "returns 404");

// ── TC08: PATCH /ai-systems/:id — partial update ─────────────────────────────
console.log("\nTC08: Partial update AI system");
const { status: s8, data: d8 } = await req<Record<string, unknown>>("PATCH", `/ai-systems/${systemId}`, {
  body: { status: "deprecated", obligations_note: "System retired" },
  cookie: authCookie,
});
assert(s8 === 200, "status 200");
assert(d8.status === "deprecated", "status updated");
assert(d8.obligations_note === "System retired", "obligations_note updated");
assert(d8.name === "Customer Scoring Engine", "name unchanged");

// ── TC09: PATCH validation — invalid eu_nexus ─────────────────────────────────
console.log("\nTC09: PATCH validation — invalid eu_nexus");
const { status: s9 } = await req("PATCH", `/ai-systems/${systemId}`, { body: { eu_nexus: "maybe" }, cookie: authCookie });
assert(s9 === 400, "rejects invalid eu_nexus with 400");

// ── TC10: Create second system, test role filter ───────────────────────────────
console.log("\nTC10: Create second system + filter by role");
await req("POST", "/ai-systems", {
  body: { name: "Internal Chatbot", role: "deployer", risk_tier: "limited", status: "pilot" },
  cookie: authCookie,
});
const { data: d10 } = await req<{ systems: Record<string, unknown>[] }>("GET", "/ai-systems?role=deployer", { cookie: authCookie });
assert(
  d10.systems.every((s) => s.role === "deployer"),
  "role filter: all results have role=deployer",
);

// ── TC11: DELETE /ai-systems/:id ──────────────────────────────────────────────
console.log("\nTC11: Delete AI system");
const { status: s11 } = await req("DELETE", `/ai-systems/${systemId}`, { cookie: authCookie });
assert(s11 === 204, "status 204");

const { status: s11b } = await req("GET", `/ai-systems/${systemId}`, { cookie: authCookie });
assert(s11b === 404, "deleted system returns 404 on subsequent GET");

// ── TC12: DELETE — 404 for already-deleted ────────────────────────────────────
console.log("\nTC12: Delete already-deleted system");
const { status: s12 } = await req("DELETE", `/ai-systems/${systemId}`, { cookie: authCookie });
assert(s12 === 404, "returns 404 for already-deleted system");

// ─────────────────────────────────────────────────────────────────────────────
console.log("\n" + "━".repeat(50));
console.log(`Results: ${pass} passed, ${fail} failed out of ${pass + fail} tests`);
if (fail > 0) process.exit(1);
