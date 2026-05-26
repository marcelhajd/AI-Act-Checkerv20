---
name: Classification Integration — Phase 8
description: GET /ai-systems/:id/classification endpoint, ClassificationSection component, report section, assessment_id PATCH fix.
---

## Endpoint

`GET /api/ai-systems/:id/classification` — registered in `routes/aiSystems.ts` BEFORE `GET /ai-systems/:id` (to avoid route collision). Protected by existing `router.use("/ai-systems", requireAuth)` guard in `routes/index.ts`.

Response shapes:
- No assessment_id: `{ ai_system_id, assessment_id: null, classified: false }`
- assessment_id set, no result row: `{ ai_system_id, assessment_id, classified: false }`
- Full result: `{ ai_system_id, assessment_id, classified: true, result_id, role, risk_category, confidence, explanation_summary, readiness_scores: { implementation_readiness_pct, evidence_completeness_pct, ownership_coverage_pct }, triggered_rules: TriggeredRule[], gaps: ClassificationGap[], saved_at, updated_at }`

## Bug found and fixed: assessment_id missing from updateAISystem

`UpdateAISystemInput` in `db/aiSystems.ts` did not include `assessment_id`. The field exists on the DB schema and `CreateAISystemInput`, but the PATCH whitelist silently dropped it. Fix: added `assessment_id?: string | null` to the interface and the corresponding update push in `updateAISystem()`.

**Why:** The PATCH whitelist is an explicit allowlist — omitting a field means it is silently ignored. Always check the whitelist when adding a new field to the schema.

## Frontend types added to api.ts

Three new exported interfaces: `ClassificationTriggeredRule`, `ClassificationGap`, `ClassificationReadinessScores`, `ClassificationResult`. New exported function: `getClassification(aiSystemId: string): Promise<ClassificationResult>`.

## SystemDetailPage

`ClassificationSection` is imported and rendered BEFORE `EvidenceSection`, so the classification result is the first expandable section below the system profile card and obligations note.

## ReportPage

`ClassificationReportSection` is a new inline sub-component rendered between `SystemProfile` and `ReadinessSummary` (now Section 4). Uses print-friendly light-background style with bordered tables and warning-amber explanation box.

The `Promise.all` in `ReportPage` was extended from 4 to 5 items; the 5th is `api.getClassification(systemId)`.

## Test coverage (classification.test.ts)

TC01: unauthenticated → 401. TC02: no assessment_id → 200 + classified: false. TC03: assessment linked but not evaluated → 200 + classified: false + assessment_id present. TC04: fully evaluated → 200 + classified: true + full shape assertions including triggered_rules and gaps shapes. TC05: unknown system ID → 404.
