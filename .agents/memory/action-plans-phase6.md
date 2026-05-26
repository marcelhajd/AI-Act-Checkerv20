---
name: Action Plans — Phase 5b + 6
description: Inventory readiness scores, action_items table, CRUD, generate-from-readiness route, ActionPlanSection UI, rate limiter loopback fix.
---

## Rate limiter loopback fix

Added `skip: (req) => LOOPBACK.has(req.ip ?? "")` to loginRateLimiter in `routes/auth.ts`. Without this, sequential test runs trip the 10/15min limit because auth.test.ts alone fires 3+ login attempts. The LOOPBACK set is `{"127.0.0.1", "::1", "::ffff:127.0.0.1"}`.

**Why:** Tests connect via loopback (localhost:80 → shared proxy → API server). The rate limiter sees the loopback IP. Without the skip, running all test suites sequentially fails from the second suite onward.

## Phase 5b — Inventory readiness scores

`batchReadinessScores(systemIds: string[])` in `db/readiness.ts` runs a single SQL GROUP BY query (CASE WHEN maturity_level ...) for all system IDs in one trip. Returns a `Map<string, ReadinessScoreSummary>`.

Route handler in `routes/aiSystems.ts` uses it only when `?include_readiness_score=true`. Frontend `listAISystems(filters, includeReadinessScore = false)` passes the flag via URLSearchParams.

InventoryPage always calls `listAISystems(f, true)` and shows a mini progress bar + % in the Readiness column. "Not started" (dimmed) when no readiness checks exist.

## Phase 6 — Action items

**DB:** `action_items` table with ON DELETE CASCADE for `ai_system_id` (FK → ai_systems) and ON DELETE SET NULL for `readiness_check_id` (FK → readiness_checks). Has `readiness_area` TEXT column (denormalized) to avoid a join when readiness_check_id is later nulled.

**Generate-from-readiness idempotency:** Checks `WHERE ai_system_id = ? AND source = 'readiness_gap' AND readiness_check_id IS NOT NULL` to get already-generated items. Skips checks that are L5_DOCUMENTED_IMPLEMENTED, NA_NOT_APPLICABLE, already have a gap action, or have empty gap_description AND empty recommended_action. Safe to call multiple times.

**completed_at lifecycle:** Set to now when status transitions to `completed`; cleared to NULL when re-opened from completed to any other status. Tracked in `updateActionItem`.

**Route ordering:** `POST /api/action-items/generate-from-readiness/:ai_system_id` must be registered BEFORE `GET /api/action-items/:id` and `PATCH /api/action-items/:id` to avoid "generate-from-readiness" matching as an `:id` param.

## Status quick-cycle

ActionCard has a clickable circular status indicator (checkbox-style). Clicking it advances through open → in_progress → blocked → completed → open. Overdue items get a red border. "Completed" items get a strikethrough title.

## Test coverage (52 tests)

Patterns: same export {} + login() + createTestSystem/deleteTestSystem. TC10 bootstraps readiness + patches 2 checks with gap info, then generates; asserts created=2, source=readiness_gap, priority/assignee propagation. TC11 confirms idempotency (created=0 on second call, total still 3). TC13 confirms ON DELETE CASCADE.
