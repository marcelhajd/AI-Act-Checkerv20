/**
 * Evidence API tests
 *
 * Runs entirely in-process via the live server at localhost:80/api.
 * Start the API server workflow before running these tests.
 * Requires ADMIN_PASSWORD environment variable.
 */

export {}; // TypeScript module — allows top-level await, avoids global scope conflicts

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
  if (!password) {
    console.error("ADMIN_PASSWORD not set — cannot authenticate for Evidence tests.");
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

// Create a temporary AI system for testing
async function createTestSystem(cookie: string): Promise<string> {
  const res = await fetch(`${BASE}/ai-systems`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ name: `Evidence Test System ${Date.now()}`, role: "provider", risk_tier: "high" }),
  });
  const data = await res.json() as Record<string, unknown>;
  return data.id as string;
}

async function deleteTestSystem(id: string, cookie: string): Promise<void> {
  await fetch(`${BASE}/ai-systems/${id}`, { method: "DELETE", headers: { Cookie: cookie } });
}

// ─────────────────────────────────────────────────────────────────────────────
console.log("\n=== Evidence API Tests ===\n");

const authCookie = await login();
const systemId = await createTestSystem(authCookie);

// ── TC01: Unauthenticated access returns 401 ─────────────────────────────────
console.log("TC01: Unauthenticated routes return 401");
const { status: u1 } = await req("GET", `/evidence?ai_system_id=${systemId}`);
assert(u1 === 401, "GET /evidence without auth → 401");
const { status: u2 } = await req("POST", "/evidence", { body: { ai_system_id: systemId, evidence_type: "other", title: "X" } });
assert(u2 === 401, "POST /evidence without auth → 401");

// ── TC02: Create evidence item ────────────────────────────────────────────────
console.log("\nTC02: Create evidence item");
const { status: s2, data: d2 } = await req<Record<string, unknown>>("POST", "/evidence", {
  body: {
    ai_system_id: systemId,
    control_id: "C-001",
    evidence_type: "technical_documentation",
    title: "Technical Documentation v1",
    description: "Initial technical documentation",
    evidence_text: "See internal wiki",
    evidence_url: "https://wiki.example.com/ai-docs",
    owner: "Engineering Team",
    status: "collected",
  },
  cookie: authCookie,
});
assert(s2 === 201, "status 201");
assert(typeof d2.id === "string" && (d2.id as string).length > 0, "has id");
assert(d2.ai_system_id === systemId, "ai_system_id matches");
assert(d2.control_id === "C-001", "control_id matches");
assert(d2.evidence_type === "technical_documentation", "evidence_type matches");
assert(d2.title === "Technical Documentation v1", "title matches");
assert(d2.status === "collected", "status matches");
assert(d2.owner === "Engineering Team", "owner matches");
assert(typeof d2.created_at === "string", "has created_at");

const evidenceId = d2.id as string;

// ── TC03: Create second evidence item ─────────────────────────────────────────
console.log("\nTC03: Create second evidence item (status: missing)");
const { status: s3, data: d3 } = await req<Record<string, unknown>>("POST", "/evidence", {
  body: {
    ai_system_id: systemId,
    evidence_type: "risk_management_note",
    title: "Risk Management Framework",
    status: "missing",
  },
  cookie: authCookie,
});
assert(s3 === 201, "status 201");
assert(d3.evidence_type === "risk_management_note", "evidence_type matches");
assert(d3.status === "missing", "status defaults to missing");
assert(d3.control_id === null, "control_id is null when not provided");

// ── TC04: Validation — missing required fields ─────────────────────────────────
console.log("\nTC04: Validation — missing required fields");
const { status: v1 } = await req("POST", "/evidence", {
  body: { ai_system_id: systemId, evidence_type: "other" },
  cookie: authCookie,
});
assert(v1 === 400, "missing title → 400");
const { status: v2 } = await req("POST", "/evidence", {
  body: { ai_system_id: systemId, title: "X" },
  cookie: authCookie,
});
assert(v2 === 400, "missing evidence_type → 400");
const { status: v3 } = await req("POST", "/evidence", {
  body: { evidence_type: "other", title: "X" },
  cookie: authCookie,
});
assert(v3 === 400, "missing ai_system_id → 400");
const { status: v4 } = await req("POST", "/evidence", {
  body: { ai_system_id: systemId, evidence_type: "other", title: "X", status: "unknown_status" },
  cookie: authCookie,
});
assert(v4 === 400, "invalid status → 400");

// ── TC05: List evidence by ai_system_id ──────────────────────────────────────
console.log("\nTC05: List evidence by ai_system_id");
const { status: s5, data: d5 } = await req<{ total: number; items: unknown[] }>(
  "GET", `/evidence?ai_system_id=${systemId}`, { cookie: authCookie }
);
assert(s5 === 200, "status 200");
assert(typeof d5.total === "number" && d5.total === 2, `total is 2 (got ${d5.total})`);
assert(Array.isArray(d5.items) && d5.items.length === 2, "items has 2 entries");

// ── TC06: List requires ai_system_id ─────────────────────────────────────────
console.log("\nTC06: List without ai_system_id → 400");
const { status: s6 } = await req("GET", "/evidence", { cookie: authCookie });
assert(s6 === 400, "missing ai_system_id query param → 400");

// ── TC07: GET /evidence/:id ───────────────────────────────────────────────────
console.log("\nTC07: Get evidence item by ID");
const { status: s7, data: d7 } = await req<Record<string, unknown>>(
  "GET", `/evidence/${evidenceId}`, { cookie: authCookie }
);
assert(s7 === 200, "status 200");
assert(d7.id === evidenceId, "id matches");
assert(d7.title === "Technical Documentation v1", "title matches");

// ── TC08: 404 for unknown ID ──────────────────────────────────────────────────
console.log("\nTC08: 404 for unknown evidence ID");
const { status: s8 } = await req("GET", "/evidence/does-not-exist-xyz", { cookie: authCookie });
assert(s8 === 404, "unknown id → 404");

// ── TC09: PATCH — partial update ─────────────────────────────────────────────
console.log("\nTC09: Partial update evidence item");
const { status: s9, data: d9 } = await req<Record<string, unknown>>(
  "PATCH", `/evidence/${evidenceId}`,
  {
    body: { status: "reviewed", owner: "Legal Team", description: "Updated description" },
    cookie: authCookie,
  }
);
assert(s9 === 200, "status 200");
assert(d9.status === "reviewed", "status updated");
assert(d9.owner === "Legal Team", "owner updated");
assert(d9.description === "Updated description", "description updated");
assert(d9.title === "Technical Documentation v1", "title unchanged");
assert(d9.evidence_type === "technical_documentation", "evidence_type unchanged");

// ── TC10: PATCH validation — invalid evidence_type ────────────────────────────
console.log("\nTC10: PATCH validation — invalid evidence_type");
const { status: s10 } = await req("PATCH", `/evidence/${evidenceId}`, {
  body: { evidence_type: "not_a_type" },
  cookie: authCookie,
});
assert(s10 === 400, "invalid evidence_type → 400");

// ── TC11: PATCH — 404 for unknown ID ─────────────────────────────────────────
console.log("\nTC11: PATCH unknown evidence ID → 404");
const { status: s11 } = await req("PATCH", "/evidence/does-not-exist-xyz", {
  body: { status: "collected" },
  cookie: authCookie,
});
assert(s11 === 404, "unknown id → 404");

// ── TC12: DELETE /evidence/:id ────────────────────────────────────────────────
console.log("\nTC12: Delete evidence item");
const { status: s12 } = await req("DELETE", `/evidence/${evidenceId}`, { cookie: authCookie });
assert(s12 === 204, "status 204");

const { status: s12b } = await req("GET", `/evidence/${evidenceId}`, { cookie: authCookie });
assert(s12b === 404, "deleted item returns 404 on subsequent GET");

// ── TC13: DELETE — 404 for already-deleted ────────────────────────────────────
console.log("\nTC13: Delete already-deleted item → 404");
const { status: s13 } = await req("DELETE", `/evidence/${evidenceId}`, { cookie: authCookie });
assert(s13 === 404, "already-deleted → 404");

// ── TC14: AI system deletion cascades to evidence ────────────────────────────
console.log("\nTC14: Cascade delete — AI system deletion removes its evidence");
const cascadeSystemId = await createTestSystem(authCookie);
await req("POST", "/evidence", {
  body: { ai_system_id: cascadeSystemId, evidence_type: "other", title: "Cascade test" },
  cookie: authCookie,
});
const { data: beforeDelete } = await req<{ total: number }>("GET", `/evidence?ai_system_id=${cascadeSystemId}`, { cookie: authCookie });
assert(beforeDelete.total === 1, "1 evidence item before cascade delete");
await deleteTestSystem(cascadeSystemId, authCookie);
const { data: afterDelete } = await req<{ total: number }>("GET", `/evidence?ai_system_id=${cascadeSystemId}`, { cookie: authCookie });
assert(afterDelete.total === 0, "0 evidence items after AI system deletion (cascade)");

// Cleanup remaining test system
await deleteTestSystem(systemId, authCookie);

// ─────────────────────────────────────────────────────────────────────────────
console.log("\n" + "━".repeat(50));
console.log(`Results: ${pass} passed, ${fail} failed out of ${pass + fail} tests`);
if (fail > 0) process.exit(1);
