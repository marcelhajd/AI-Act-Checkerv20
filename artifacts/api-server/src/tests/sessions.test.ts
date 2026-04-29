/**
 * Persistence tests for checker_sessions repository.
 * Runs against the live SQLite DB — no server required.
 *
 * Run with: pnpm --filter @workspace/api-server run test:sessions
 */
import { saveSession, loadSession, listSessions, deleteSession, sessionCount, type SessionPayload } from "../db/sessions.js";
import db from "../db/index.js";

let passed = 0;
let failed = 0;

function assert(condition: boolean, msg: string) {
  if (condition) { console.log(`  ✅ ${msg}`); passed++; }
  else { console.log(`  ❌ FAIL: ${msg}`); failed++; }
}

const BASE_PAYLOAD: SessionPayload = {
  company_name: "Acme AI",
  sector: "employment",
  company_size: "sme",
  geography: "eu_only",
  answers: [
    { question_id: "role_hint", value: "deployer" },
    { question_id: "biometric_id", value: "no" },
  ],
  label: "Test session",
};

console.log("=== Persistence Tests: checker_sessions ===\n");

// ── Test 1: Save → Load round-trip ───────────────────────────────────────────
console.log("Test 1: Save → Load returns equivalent payload");

const saved = saveSession(BASE_PAYLOAD);

assert(typeof saved.id === "string" && saved.id.length > 0, `has id (${saved.id})`);
assert(saved.label === "Test session", `label preserved`);
assert(saved.payload.company_name === BASE_PAYLOAD.company_name, `company_name matches`);
assert(saved.payload.sector === BASE_PAYLOAD.sector, `sector matches`);
assert(saved.payload.answers.length === BASE_PAYLOAD.answers.length, `answers length matches`);
assert(saved.schema_version === 1, `schema_version is 1`);
assert(typeof saved.created_at === "string" && saved.created_at.length > 0, `created_at set`);
assert(saved.created_at === saved.updated_at, `created_at === updated_at on creation`);

const loaded = loadSession(saved.id);
assert(loaded !== null, `loadSession returns non-null`);
assert(loaded?.payload.company_name === BASE_PAYLOAD.company_name, `loaded payload matches`);
assert(loaded?.payload.answers[0]?.question_id === "role_hint", `answers preserved`);

console.log();

// ── Test 2: Upsert updates updated_at ────────────────────────────────────────
console.log("Test 2: Upsert updates updated_at but preserves created_at");

await new Promise((r) => setTimeout(r, 10));

const updatedPayload: SessionPayload = { ...BASE_PAYLOAD, company_name: "Updated Corp", label: "Updated label" };
const updated = saveSession(updatedPayload, saved.id);

assert(updated.id === saved.id, `id is unchanged after upsert`);
assert(updated.payload.company_name === "Updated Corp", `payload updated`);
assert(updated.label === "Updated label", `label updated`);
assert(updated.created_at === saved.created_at, `created_at preserved`);
assert(updated.updated_at > saved.updated_at, `updated_at bumped (${saved.updated_at} → ${updated.updated_at})`);

console.log();

// ── Test 3: List ──────────────────────────────────────────────────────────────
console.log("Test 3: listSessions returns the saved session");

const sessions = listSessions(10, 0);
const found = sessions.find((s) => s.id === saved.id);
assert(found !== undefined, `listSessions includes the saved session`);
assert(Array.isArray(sessions), `listSessions returns array`);

console.log();

// ── Test 4: Validation rejects bad payloads ───────────────────────────────────
console.log("Test 4: Validation rejects payloads missing required fields");

const cases: [unknown, string][] = [
  [{}, "empty object"],
  [{ company_name: "X" }, "missing sector/geography/answers"],
  [{ ...BASE_PAYLOAD, answers: "not-an-array" }, "answers not an array"],
  [{ ...BASE_PAYLOAD, answers: [{ question_id: 42, value: "yes" }] }, "answer with non-string question_id"],
];

for (const [bad, label] of cases) {
  let threw = false;
  try { saveSession(bad); } catch { threw = true; }
  assert(threw, `validation rejects: ${label}`);
}

console.log();

// ── Test 5: Delete removes session ─────────────────────────────────────────
console.log("Test 5: deleteSession removes the row");

const s2 = saveSession(BASE_PAYLOAD);
const beforeCount = sessionCount();
const deleted = deleteSession(s2.id);
assert(deleted === true, `deleteSession returns true`);
assert(loadSession(s2.id) === null, `loadSession returns null after delete`);
assert(sessionCount() === beforeCount - 1, `session count decreased`);

const notDeleted = deleteSession("non-existent-id");
assert(notDeleted === false, `deleteSession returns false for non-existent id`);

console.log();

// ── Test 6: Edge cases ────────────────────────────────────────────────────────
console.log("Test 6: Edge cases");

const emptyAnswers = saveSession({ ...BASE_PAYLOAD, answers: [] });
assert(emptyAnswers.payload.answers.length === 0, `empty answers array accepted`);
deleteSession(emptyAnswers.id);

const longLabel = saveSession({ ...BASE_PAYLOAD, label: "A".repeat(500) });
assert(longLabel.label.length === 500, `long label stored correctly`);
deleteSession(longLabel.id);

// Cleanup
deleteSession(saved.id);
db.close();

console.log();
console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
console.log(`Results: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
