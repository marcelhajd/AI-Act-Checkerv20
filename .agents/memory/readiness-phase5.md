---
name: Readiness — Phase 5
description: AI Act readiness/gap assessment module — DB schema, API routes, frontend component, test patterns, score model.
---

## Rule

Readiness checks are bootstrapped per AI system across 12 fixed RequirementAreas. The bootstrap endpoint is idempotent — calling it multiple times never creates duplicates (enforced by `UNIQUE(ai_system_id, requirement_area)` constraint + INSERT-only-missing logic in the repo).

**Why:** Users may accidentally hit Initialize multiple times; the constraint + repo logic makes it safe regardless.

## Route ordering

`POST /api/readiness/bootstrap/:ai_system_id` must be registered BEFORE `PATCH /api/readiness/:id` in the router, otherwise "bootstrap" gets matched as the `:id` parameter and the route never fires.

**How to apply:** Keep the bootstrap route first in `routes/readiness.ts`.

## Auth guard pattern

`router.use("/readiness", requireAuth)` in `routes/index.ts` — same path-scoped guard pattern used for `/ai-systems` and `/evidence`. Do NOT use requireAuth inside the sub-router itself.

## Score model (frontend-calculated)

- L5_DOCUMENTED_IMPLEMENTED = 100
- L4_DOCUMENTED_IMPLEMENTATION_IN_PROGRESS = 75
- L3_DOCUMENTED_NOT_IMPLEMENTED = 50
- L6_IMPLEMENTED_NOT_DOCUMENTED = 50
- L2_DOCUMENTATION_IN_PROGRESS = 25
- L1_NOT_DOCUMENTED_NOT_IMPLEMENTED = 0
- NA_NOT_APPLICABLE = null (excluded from denominator entirely)

Score = sum / count(non-NA checks). Lives in `MATURITY_SCORE` record in `api.ts`.

## Evidence linkage

Evidence count per readiness area is computed client-side in `ReadinessSection.tsx` via `EVIDENCE_TYPE_TO_AREA` mapping:
- risk_management_note → RISK_MANAGEMENT_SYSTEM
- data_governance_note → DATA_AND_DATA_GOVERNANCE
- human_oversight_process → HUMAN_OVERSIGHT
- technical_documentation → TECHNICAL_DOCUMENTATION
- logging_or_records → RECORDS_LOGGING
- post_market_monitoring → POST_MARKET_MONITORING
- incident_management → SERIOUS_INCIDENT_MANAGEMENT

ReadinessSection fetches its own evidence items independently (parallel with readiness checks).

## DB constraint

`UNIQUE(ai_system_id, requirement_area)` enforces one row per area per system at DB level. Cascade delete on ai_system_id FK ensures readiness checks are removed when the AI system is deleted.

## Tests (36 total)

Patterns: `export {}` at top, top-level await, login() helper, createTestSystem/deleteTestSystem helpers, cleanup at end. TC12 tests cascade delete via AI system deletion.
