---
name: Evidence — Phase 4
description: Evidence capture implementation details — DB schema, API routes, frontend component, test patterns.
---

## Rule

Evidence items belong to an AI system (`ai_system_id` FK with ON DELETE CASCADE). They are always fetched by `ai_system_id` query param on the list endpoint — the list endpoint requires that param.

**Why:** Evidence without an AI system is orphaned data. Cascade delete keeps the DB clean when an AI system is removed.

## DB table

`evidence_items` — added directly to the `db.exec()` CREATE TABLE IF NOT EXISTS block in `db/index.ts`. For existing databases the CREATE TABLE IF NOT EXISTS is idempotent so no separate ALTER migration was needed.

## Route protection pattern

`router.use("/evidence", requireAuth)` in `routes/index.ts` — same path-scoped pattern used for `/ai-systems`. Do NOT use `router.use(requireAuth)` inside the sub-router — that applies to ALL requests reaching the router, not just matched routes.

## Rate limiting (Phase 3b)

`express-rate-limit` v8 installed in `artifacts/api-server`. Applied only to `POST /api/auth/login` as a route-level middleware:
```ts
const loginRateLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false, ... });
router.post("/auth/login", loginRateLimiter, handler);
```
v8 uses `limit` not `max`. `skipSuccessfulRequests: false` (all attempts counted). No rate limiting on other routes.

## SESSION_SECRET note

SESSION_SECRET should be a separate Replit Secret from ADMIN_PASSWORD. Falls back to ADMIN_PASSWORD if not set (MVP acceptable). Document this in auth.ts and in the pre-deploy checklist.

## Frontend component pattern

`EvidenceSection.tsx` — self-contained: owns its own data fetch, add/edit/delete state. Receives `aiSystemId` and `onRequireReauth` as props. EvidenceForm handles both create and update (pass `initial` prop for edit mode). EvidenceCard handles per-item display + inline delete confirm.

## Test pattern

`evidence.test.ts` uses same `export {}` + top-level await + login() helper pattern as `aiSystems.test.ts`. Creates a fresh AI system at the start, cleans it up at the end. TC14 tests cascade delete by deleting the AI system and verifying evidence count drops to 0.
