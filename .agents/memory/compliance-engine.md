---
name: Shared compliance engine
description: Phase 1 refactor — canonical rules engine extracted into lib/compliance-engine, consumed by both frontend and backend.
---

## Rule

Both artifacts must import evaluateAssessment, CONTROLS, QUESTIONS, and all engine types exclusively from `@workspace/compliance-engine`. Do NOT recreate local copies.

**Why:** Duplicate copies diverged (D1–D4 differences) causing frontend and backend to produce different results for the same inputs. Shared lib is the single source of truth.

**How to apply:** Any future compliance rule change goes in `lib/compliance-engine/src/engine/rules.ts` only. Controls go in `lib/compliance-engine/src/data/controls.ts`. Questions go in `lib/compliance-engine/src/data/questions.ts`. After editing, run `pnpm run typecheck:libs` to rebuild, then run `pnpm --filter @workspace/compliance-engine run test` and `pnpm --filter @workspace/api-server run test`.

## Resolved divergences (D1–D4)

- **D1**: `HIGH_RISK_SECTORS` includes `"finance"` (Annex III covers credit/insurance).
- **D2**: `computeConfidence()` gives +0.5 for "unsure" answers (partial credit, not binary).
- **D3**: Limited-risk rules (RISK-L01–L04) fire for any risk level; only upgrade category from minimal→limited. A high-risk system can still have Article 50 obligations.
- **D4**: `buildExplanationSummary()` uses full sector label map, not raw `.replace(/_/g, " ")`.

## Lib structure

```
lib/compliance-engine/
  src/types.ts          — engine types (AIRole, RiskCategory, IntakeData, etc.)
  src/data/controls.ts  — 25 CONTROLS
  src/data/questions.ts — 18 QUESTIONS
  src/engine/rules.ts   — evaluateAssessment() + private helpers
  src/index.ts          — public re-exports
  src/tests/            — excluded from tsc composite build; run with tsx
  tsconfig.json         — exclude: ["src/tests"] to avoid Node/console type errors
```

## Pre-existing typecheck issues (NOT caused by Phase 1)

- `artifacts/api-server/src/routes/sessions.ts` — `string | string[]` Express param type errors
- `artifacts/api-server/src/tests/evaluate.integration.test.ts` — top-level await TS errors (file runs fine with tsx)
These existed before Phase 1 and are unrelated.
