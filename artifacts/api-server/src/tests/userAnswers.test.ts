/**
 * Persistence tests for user_answers repository.
 * Runs against the live SQLite DB — no server required.
 *
 * Run with: pnpm --filter @workspace/api-server run test:user-answers
 */
import { saveAnswers, loadAnswers, listAnswers, deleteAnswers } from "../db/userAnswers.js";
import db from "../db/index.js";

let passed = 0;
let failed = 0;

function assert(condition: boolean, msg: string) {
  if (condition) { console.log(`  ✅ ${msg}`); passed++; }
  else { console.log(`  ❌ FAIL: ${msg}`); failed++; }
}

function assertThrows(fn: () => unknown, msg: string) {
  try { fn(); console.log(`  ❌ FAIL (no throw): ${msg}`); failed++; }
  catch { console.log(`  ✅ ${msg}`); passed++; }
}

// Clean up test rows before and after
const TEST_PREFIX = "test-ua-";
function cleanup() {
  db.prepare("DELETE FROM user_answers WHERE id LIKE ?").run(`${TEST_PREFIX}%`);
}

const SAMPLE_ANSWERS = [
  { question_id: "role_hint", value: "deployer" },
  { question_id: "biometric_id", value: "no" },
];

cleanup();

console.log("=== Persistence Tests: user_answers ===\n");

// ── 1. save → load round-trip ────────────────────────────────────────────────
console.log("1. save → load round-trip");
{
  const id = `${TEST_PREFIX}1`;
  const record = saveAnswers(id, SAMPLE_ANSWERS);
  assert(record.id === id, "returned record has correct id");
  assert(typeof record.created_at === "string" && record.created_at.length > 0, "created_at is set");
  assert(typeof record.updated_at === "string" && record.updated_at.length > 0, "updated_at is set");
  assert(JSON.stringify(record.answers) === JSON.stringify(SAMPLE_ANSWERS), "answers round-trip correctly");

  const loaded = loadAnswers(id);
  assert(loaded !== null, "loadAnswers returns a record");
  assert(loaded!.id === id, "loaded id matches");
  assert(JSON.stringify(loaded!.answers) === JSON.stringify(SAMPLE_ANSWERS), "loaded answers match saved");
}

// ── 2. update (upsert) bumps updated_at but keeps created_at ─────────────────
console.log("\n2. update preserves created_at, bumps updated_at");
{
  const id = `${TEST_PREFIX}2`;
  saveAnswers(id, SAMPLE_ANSWERS);
  const first = loadAnswers(id)!;

  // wait 2ms to guarantee timestamp difference
  await new Promise<void>((r) => setTimeout(r, 2));

  const updated = [{ question_id: "role_hint", value: "provider" }];
  saveAnswers(id, updated);
  const second = loadAnswers(id)!;

  assert(second.created_at === first.created_at, "created_at is unchanged after update");
  assert(second.updated_at >= first.updated_at, "updated_at is >= original (bumped or same ms)");
  assert(JSON.stringify(second.answers) === JSON.stringify(updated), "answers reflect the update");
}

// ── 3. second save of same id does not create a duplicate ────────────────────
console.log("\n3. upsert does not create duplicate rows");
{
  const id = `${TEST_PREFIX}3`;
  saveAnswers(id, SAMPLE_ANSWERS);
  saveAnswers(id, SAMPLE_ANSWERS);
  saveAnswers(id, SAMPLE_ANSWERS);
  const count = (db.prepare("SELECT count(*) as c FROM user_answers WHERE id = ?").get(id) as { c: number }).c;
  assert(count === 1, "only one row exists after three saves with same id");
}

// ── 4. listAnswers returns all records, newest first ─────────────────────────
console.log("\n4. listAnswers ordering");
{
  const idA = `${TEST_PREFIX}4a`;
  const idB = `${TEST_PREFIX}4b`;
  saveAnswers(idA, [{ question_id: "q1", value: "a" }]);
  await new Promise<void>((r) => setTimeout(r, 2));
  saveAnswers(idB, [{ question_id: "q1", value: "b" }]);

  const list = listAnswers();
  const ids = list.map((r) => r.id);
  const idxA = ids.indexOf(idA);
  const idxB = ids.indexOf(idB);
  assert(idxA !== -1, "idA is in the list");
  assert(idxB !== -1, "idB is in the list");
  assert(idxB < idxA, "newer record (idB) appears before older (idA)");
}

// ── 5. loadAnswers returns null for missing id ────────────────────────────────
console.log("\n5. loadAnswers returns null for unknown id");
{
  const result = loadAnswers("this-id-does-not-exist");
  assert(result === null, "returns null for unknown id");
}

// ── 6. deleteAnswers removes the record ──────────────────────────────────────
console.log("\n6. deleteAnswers");
{
  const id = `${TEST_PREFIX}6`;
  saveAnswers(id, SAMPLE_ANSWERS);
  assert(loadAnswers(id) !== null, "record exists before delete");
  const deleted = deleteAnswers(id);
  assert(deleted === true, "deleteAnswers returns true");
  assert(loadAnswers(id) === null, "record is gone after delete");
}

// ── 7. deleteAnswers returns false for unknown id ─────────────────────────────
console.log("\n7. deleteAnswers on missing id");
{
  const deleted = deleteAnswers("no-such-id-xyz");
  assert(deleted === false, "returns false for non-existent id");
}

// ── 8. saveAnswers rejects empty id ──────────────────────────────────────────
console.log("\n8. validation — empty id");
{
  assertThrows(() => saveAnswers("", SAMPLE_ANSWERS), "saveAnswers throws for empty id");
}

// ── 9. complex nested answers round-trip ─────────────────────────────────────
console.log("\n9. complex nested answers round-trip");
{
  const id = `${TEST_PREFIX}9`;
  const complexPayload = {
    intake: { company_name: "Acme AI", sector: "employment", company_size: "sme", geography: "eu_only" },
    answers: SAMPLE_ANSWERS,
  };
  saveAnswers(id, complexPayload);
  const loaded = loadAnswers(id)!;
  assert(JSON.stringify(loaded.answers) === JSON.stringify(complexPayload), "nested object round-trips correctly");
}

cleanup();

console.log(`\n${"─".repeat(40)}`);
console.log(`Results: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
