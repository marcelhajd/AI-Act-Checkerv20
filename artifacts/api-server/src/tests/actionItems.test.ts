/**
 * Action Items API tests
 */

export {};

const BASE = "http://localhost:80/api";
let pass = 0;
let fail = 0;

function assert(condition: boolean, label: string, detail = ""): void {
  if (condition) { console.log(`  ✅ ${label}`); pass++; }
  else { console.error(`  ❌ FAIL: ${label}${detail ? " — " + detail : ""}`); fail++; }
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
  try { data = res.status === 204 ? (undefined as T) : ((await res.json()) as T); }
  catch { data = undefined as T; }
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
    body: JSON.stringify({ name: `ActionItems Test System ${Date.now()}`, role: "provider", risk_tier: "high" }),
  });
  return ((await res.json()) as Record<string, unknown>).id as string;
}

async function deleteTestSystem(id: string, cookie: string): Promise<void> {
  await fetch(`${BASE}/ai-systems/${id}`, { method: "DELETE", headers: { Cookie: cookie } });
}

// ─────────────────────────────────────────────────────────────────────────────
console.log("\n=== Action Items API Tests ===\n");

const authCookie = await login();
const systemId = await createTestSystem(authCookie);

// ── TC01: Unauthenticated → 401 ───────────────────────────────────────────────
console.log("TC01: Unauthenticated routes return 401");
const { status: u1 } = await req("GET", `/action-items?ai_system_id=${systemId}`);
assert(u1 === 401, "GET /action-items without auth → 401");
const { status: u2 } = await req("POST", "/action-items");
assert(u2 === 401, "POST /action-items without auth → 401");
const { status: u3 } = await req("POST", `/action-items/generate-from-readiness/${systemId}`);
assert(u3 === 401, "POST generate-from-readiness without auth → 401");

// ── TC02: Create action item ──────────────────────────────────────────────────
console.log("\nTC02: Create action item");
const { status: s2, data: d2 } = await req<Record<string, unknown>>("POST", "/action-items", {
  body: {
    ai_system_id: systemId,
    title: "Complete risk management documentation",
    description: "Document the risk assessment process",
    assignee: "Legal Team",
    due_date: "2026-09-30",
    priority: "high",
    status: "open",
    source: "manual",
  },
  cookie: authCookie,
});
assert(s2 === 201, "status 201");
assert(typeof d2.id === "string", "has id");
assert(d2.ai_system_id === systemId, "ai_system_id matches");
assert(d2.title === "Complete risk management documentation", "title matches");
assert(d2.priority === "high", "priority matches");
assert(d2.status === "open", "status matches");
assert(d2.source === "manual", "source matches");
assert(d2.assignee === "Legal Team", "assignee matches");
assert(d2.due_date === "2026-09-30", "due_date matches");
assert(d2.readiness_check_id === null, "readiness_check_id is null for manual item");
assert(d2.completed_at === null, "completed_at is null initially");
const itemId = d2.id as string;

// ── TC03: Validation — missing required fields ────────────────────────────────
console.log("\nTC03: Validation — missing required fields");
const { status: v1 } = await req("POST", "/action-items", {
  body: { ai_system_id: systemId }, cookie: authCookie,
});
assert(v1 === 400, "missing title → 400");
const { status: v2 } = await req("POST", "/action-items", {
  body: { title: "No system" }, cookie: authCookie,
});
assert(v2 === 400, "missing ai_system_id → 400");

// ── TC04: Invalid enum values → 400 ──────────────────────────────────────────
console.log("\nTC04: Invalid enum values → 400");
const { status: e1 } = await req("POST", "/action-items", {
  body: { ai_system_id: systemId, title: "Test", status: "not_a_status" }, cookie: authCookie,
});
assert(e1 === 400, "invalid status on create → 400");
const { status: e2 } = await req("POST", "/action-items", {
  body: { ai_system_id: systemId, title: "Test", priority: "urgent" }, cookie: authCookie,
});
assert(e2 === 400, "invalid priority on create → 400");
const { status: e3 } = await req("PATCH", `/action-items/${itemId}`, {
  body: { status: "unknown" }, cookie: authCookie,
});
assert(e3 === 400, "invalid status on patch → 400");

// ── TC05: List by ai_system_id ────────────────────────────────────────────────
console.log("\nTC05: List action items by ai_system_id");
const { status: s5, data: d5 } = await req<{ total: number; items: unknown[] }>(
  "GET", `/action-items?ai_system_id=${systemId}`, { cookie: authCookie }
);
assert(s5 === 200, "status 200");
assert(d5.total === 1, `total is 1 (got ${d5.total})`);
assert(Array.isArray(d5.items) && d5.items.length === 1, "items array has 1 entry");

// List without param → 400
const { status: s5b } = await req("GET", "/action-items", { cookie: authCookie });
assert(s5b === 400, "missing ai_system_id → 400");

// ── TC06: GET by ID ───────────────────────────────────────────────────────────
console.log("\nTC06: GET action item by ID");
const { status: s6, data: d6 } = await req<Record<string, unknown>>(
  "GET", `/action-items/${itemId}`, { cookie: authCookie }
);
assert(s6 === 200, "status 200");
assert(d6.id === itemId, "id matches");
assert(d6.title === "Complete risk management documentation", "title matches");

// GET unknown → 404
const { status: s6b } = await req("GET", "/action-items/does-not-exist", { cookie: authCookie });
assert(s6b === 404, "unknown id → 404");

// ── TC07: PATCH update ────────────────────────────────────────────────────────
console.log("\nTC07: PATCH update action item");
const { status: s7, data: d7 } = await req<Record<string, unknown>>(
  "PATCH", `/action-items/${itemId}`,
  {
    body: {
      status: "in_progress",
      assignee: "Engineering Team",
      description: "Updated description",
      priority: "critical",
    },
    cookie: authCookie,
  }
);
assert(s7 === 200, "status 200");
assert(d7.status === "in_progress", "status updated");
assert(d7.assignee === "Engineering Team", "assignee updated");
assert(d7.description === "Updated description", "description updated");
assert(d7.priority === "critical", "priority updated");
assert(d7.title === "Complete risk management documentation", "title unchanged");
assert(d7.completed_at === null, "completed_at still null when not completed");

// ── TC08: Completing sets completed_at ────────────────────────────────────────
console.log("\nTC08: Completing action item sets completed_at");
const { status: s8, data: d8 } = await req<Record<string, unknown>>(
  "PATCH", `/action-items/${itemId}`,
  { body: { status: "completed" }, cookie: authCookie }
);
assert(s8 === 200, "status 200");
assert(d8.status === "completed", "status is completed");
assert(typeof d8.completed_at === "string" && d8.completed_at.length > 0, "completed_at is set");

// Re-opening clears completed_at
const { data: d8b } = await req<Record<string, unknown>>(
  "PATCH", `/action-items/${itemId}`,
  { body: { status: "open" }, cookie: authCookie }
);
assert(d8b.completed_at === null, "completed_at cleared when re-opened");

// ── TC09: PATCH unknown ID → 404 ─────────────────────────────────────────────
console.log("\nTC09: PATCH unknown ID → 404");
const { status: s9 } = await req("PATCH", "/action-items/does-not-exist", {
  body: { status: "open" }, cookie: authCookie,
});
assert(s9 === 404, "unknown id → 404");

// ── TC10: Generate from readiness gaps ────────────────────────────────────────
console.log("\nTC10: Generate from readiness gaps");
// Bootstrap readiness checks first, then set a gap
await req("POST", `/readiness/bootstrap/${systemId}`, { cookie: authCookie });
// Update a few checks to have gap info
const listRes = await req<{ checks: Record<string, unknown>[] }>(
  "GET", `/readiness?ai_system_id=${systemId}`, { cookie: authCookie }
);
const check1 = listRes.data.checks[0]!;
const check2 = listRes.data.checks[1]!;
await req("PATCH", `/readiness/${check1.id as string}`, {
  body: {
    maturity_level: "L2_DOCUMENTATION_IN_PROGRESS",
    gap_description: "Missing formal risk assessment",
    recommended_action: "Complete risk assessment by Q3",
    priority: "high",
    owner: "Risk Team",
    target_date: "2026-09-30",
  },
  cookie: authCookie,
});
await req("PATCH", `/readiness/${check2.id as string}`, {
  body: {
    maturity_level: "L1_NOT_DOCUMENTED_NOT_IMPLEMENTED",
    gap_description: "No QMS in place",
    recommended_action: "Implement ISO 9001 QMS",
    priority: "critical",
  },
  cookie: authCookie,
});

const { status: s10, data: d10 } = await req<{ created: number; items: Record<string, unknown>[] }>(
  "POST", `/action-items/generate-from-readiness/${systemId}`, { cookie: authCookie }
);
assert(s10 === 201, "status 201");
assert(d10.created === 2, `created 2 action items (got ${d10.created})`);
assert(d10.items.every((i) => i.source === "readiness_gap"), "all items have source=readiness_gap");
assert(
  d10.items.some((i) => i.readiness_check_id === check1.id),
  "first item linked to check1",
);
assert(
  d10.items.some((i) => i.priority === "critical"),
  "critical priority propagated",
);
assert(
  d10.items.some((i) => i.assignee === "Risk Team"),
  "owner propagated as assignee",
);

// ── TC11: Generate is idempotent ─────────────────────────────────────────────
console.log("\nTC11: Generate from readiness is idempotent");
const { data: d11 } = await req<{ created: number }>(
  "POST", `/action-items/generate-from-readiness/${systemId}`, { cookie: authCookie }
);
assert(d11.created === 0, `second generate creates 0 new items (got ${d11.created})`);

const { data: listAfter } = await req<{ total: number }>(
  "GET", `/action-items?ai_system_id=${systemId}`, { cookie: authCookie }
);
assert(listAfter.total === 3, `total items still 3 (manual + 2 generated) (got ${listAfter.total})`);

// ── TC12: DELETE action item ──────────────────────────────────────────────────
console.log("\nTC12: Delete action item");
const { status: s12 } = await req("DELETE", `/action-items/${itemId}`, { cookie: authCookie });
assert(s12 === 204, "status 204");
const { status: s12b } = await req("GET", `/action-items/${itemId}`, { cookie: authCookie });
assert(s12b === 404, "deleted item returns 404");

// DELETE unknown → 404
const { status: s12c } = await req("DELETE", `/action-items/does-not-exist`, { cookie: authCookie });
assert(s12c === 404, "already-deleted → 404");

// ── TC13: AI system cascade delete ───────────────────────────────────────────
console.log("\nTC13: Cascade delete removes action items");
const cascadeId = await createTestSystem(authCookie);
await req("POST", "/action-items", {
  body: { ai_system_id: cascadeId, title: "Cascade test" }, cookie: authCookie,
});
const { data: beforeDel } = await req<{ total: number }>(
  "GET", `/action-items?ai_system_id=${cascadeId}`, { cookie: authCookie }
);
assert(beforeDel.total === 1, "1 item before cascade");
await deleteTestSystem(cascadeId, authCookie);
const { data: afterDel } = await req<{ total: number }>(
  "GET", `/action-items?ai_system_id=${cascadeId}`, { cookie: authCookie }
);
assert(afterDel.total === 0, "0 items after AI system deletion");

// Cleanup main test system
await deleteTestSystem(systemId, authCookie);

// ─────────────────────────────────────────────────────────────────────────────
console.log("\n" + "━".repeat(50));
console.log(`Results: ${pass} passed, ${fail} failed out of ${pass + fail} tests`);
if (fail > 0) process.exit(1);
