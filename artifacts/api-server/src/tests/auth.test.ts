/**
 * Auth tests — MVP single-admin authentication
 *
 * Requires the API server to be running at localhost:80/api.
 * The server must have ADMIN_PASSWORD set in its environment for login
 * tests to pass. The test reads ADMIN_PASSWORD from its own environment
 * to use as the correct password; if not set, password-dependent tests skip.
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

function skip(label: string): void {
  console.log(`  ⏭️  SKIP: ${label}`);
}

async function req<T = unknown>(
  method: string,
  path: string,
  options: { body?: unknown; cookie?: string } = {},
): Promise<{ status: number; data: T; headers: Headers }> {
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
  return { status: res.status, data, headers: res.headers };
}

/** Extract signed cookie string from Set-Cookie header */
function extractCookie(headers: Headers): string {
  const raw = headers.get("set-cookie") ?? "";
  // Take just the name=value part before the first semicolon
  return raw.split(";")[0] ?? "";
}

// ─────────────────────────────────────────────────────────────────────────────

const ADMIN_PASSWORD = process.env["ADMIN_PASSWORD"];
const hasPassword = Boolean(ADMIN_PASSWORD);

console.log("\n=== Auth API Tests ===\n");
console.log(`ADMIN_PASSWORD configured in test env: ${hasPassword ? "yes" : "no (login tests will skip)"}\n`);

// ── TC01: GET /auth/me — unauthenticated ─────────────────────────────────────
console.log("TC01: GET /auth/me — unauthenticated");
const { status: s1, data: d1 } = await req<{ authenticated: boolean }>("GET", "/auth/me");
assert(s1 === 200, "status 200");
assert((d1 as Record<string, unknown>).authenticated === false, "authenticated is false when no cookie");

// ── TC02: GET /api/ai-systems — unauthenticated returns 401 ──────────────────
console.log("\nTC02: GET /api/ai-systems — unauthenticated returns 401");
const { status: s2 } = await req("GET", "/ai-systems");
assert(s2 === 401, "returns 401 without session cookie");

// ── TC03: POST /api/ai-systems — unauthenticated returns 401 ─────────────────
console.log("\nTC03: POST /api/ai-systems — unauthenticated returns 401");
const { status: s3 } = await req("POST", "/ai-systems", { body: { name: "Test" } });
assert(s3 === 401, "returns 401 without session cookie");

// ── TC04: Login with wrong password ──────────────────────────────────────────
console.log("\nTC04: Login with wrong password");
const { status: s4 } = await req("POST", "/auth/login", { body: { password: "definitely-wrong-password-xyz" } });
// If ADMIN_PASSWORD is not configured, expect 503; if configured, expect 401
if (hasPassword) {
  assert(s4 === 401, "returns 401 for wrong password");
} else {
  assert(s4 === 503, "returns 503 when ADMIN_PASSWORD not configured");
}

// ── TC05: Login with missing password field ───────────────────────────────────
console.log("\nTC05: Login — missing password field");
const { status: s5 } = await req("POST", "/auth/login", { body: {} });
if (hasPassword) {
  assert(s5 === 400, "returns 400 for missing password field");
} else {
  assert(s5 === 503, "returns 503 when ADMIN_PASSWORD not configured");
}

// ── TC06–TC11 require ADMIN_PASSWORD ─────────────────────────────────────────
if (!hasPassword) {
  skip("TC06: Login with correct password — ADMIN_PASSWORD not set in test env");
  skip("TC07: GET /auth/me returns authenticated after login");
  skip("TC08: GET /api/ai-systems — authenticated succeeds");
  skip("TC09: POST /api/ai-systems — authenticated succeeds");
  skip("TC10: POST /api/auth/logout — clears session");
  skip("TC11: GET /api/ai-systems — returns 401 after logout");
  console.log("\n" + "━".repeat(50));
  console.log(`Results: ${pass} passed, ${fail} failed, 6 skipped`);
  if (fail > 0) process.exit(1);
  process.exit(0);
}

// ── TC06: Login with correct password ────────────────────────────────────────
console.log("\nTC06: Login with correct password");
const { status: s6, headers: h6 } = await req("POST", "/auth/login", { body: { password: ADMIN_PASSWORD } });
assert(s6 === 200, "status 200");
const sessionCookie = extractCookie(h6);
assert(sessionCookie.startsWith("ws_session="), `Set-Cookie contains ws_session (got: ${sessionCookie.slice(0, 30)})`);

// ── TC07: GET /auth/me — authenticated ───────────────────────────────────────
console.log("\nTC07: GET /auth/me — authenticated");
const { status: s7, data: d7 } = await req<{ authenticated: boolean }>("GET", "/auth/me", { cookie: sessionCookie });
assert(s7 === 200, "status 200");
assert((d7 as Record<string, unknown>).authenticated === true, "authenticated is true with valid cookie");

// ── TC08: GET /api/ai-systems — authenticated succeeds ───────────────────────
console.log("\nTC08: GET /api/ai-systems — authenticated");
const { status: s8, data: d8 } = await req<{ total: number; systems: unknown[] }>("GET", "/ai-systems", { cookie: sessionCookie });
assert(s8 === 200, "status 200 with valid session");
assert(typeof (d8 as Record<string, unknown>).total === "number", "response has total field");

// ── TC09: POST /api/ai-systems — authenticated succeeds ──────────────────────
console.log("\nTC09: POST /api/ai-systems — authenticated");
const { status: s9, data: d9 } = await req<Record<string, unknown>>("POST", "/ai-systems", {
  body: { name: "Auth Test System", owner: "Auth Test", status: "planned" },
  cookie: sessionCookie,
});
assert(s9 === 201, "status 201 with valid session");
assert(typeof (d9 as Record<string, unknown>).id === "string", "system created with id");
const createdId = (d9 as Record<string, unknown>).id as string;

// cleanup
await req("DELETE", `/ai-systems/${createdId}`, { cookie: sessionCookie });

// ── TC10: POST /auth/logout ───────────────────────────────────────────────────
console.log("\nTC10: POST /auth/logout");
const { status: s10 } = await req("POST", "/auth/logout", { cookie: sessionCookie });
assert(s10 === 200, "logout returns 200");

// ── TC11: /api/ai-systems returns 401 after logout ───────────────────────────
console.log("\nTC11: GET /api/ai-systems — 401 after logout");
const { status: s11 } = await req("GET", "/ai-systems", { cookie: sessionCookie });
assert(s11 === 401, "returns 401 after logout (session invalidated)");

// ─────────────────────────────────────────────────────────────────────────────
console.log("\n" + "━".repeat(50));
console.log(`Results: ${pass} passed, ${fail} failed out of ${pass + fail} tests`);
if (fail > 0) process.exit(1);
