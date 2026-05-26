---
name: AI System Inventory — Phase 2
description: Phase 2 implementation — ai_systems table, CRUD API, and frontend screens for saving/viewing AI systems.
---

## Rule

The ai_systems feature spans three layers. Changes to any one layer must keep the others in sync:
1. `artifacts/api-server/src/db/aiSystems.ts` — repository (typed interfaces, row→object mapping)
2. `artifacts/api-server/src/routes/aiSystems.ts` — REST routes (registered in routes/index.ts)
3. `artifacts/eu-ai-checker/src/lib/api.ts` — frontend API client (AISystem, CreateAISystemInput, etc.)

**Why:** The frontend types must match what the backend returns exactly. Adding a DB column requires a migration in db/index.ts (ALTER TABLE try/catch pattern), updating the repository, and updating the frontend types.

## Navigation pattern

The app uses state-based navigation (Screen type in types/index.ts), not URL routing. Two new screens were added:
- `"inventory"` → `InventoryPage` (in `src/pages/`)
- `"system_detail"` → `SystemDetailPage` (in `src/pages/`)

App.tsx holds `selectedSystemId` state; `handleViewSystem(id)` sets it and navigates to system_detail.

## Security note

AI systems routes are currently UNPROTECTED — no auth exists in the project. Both the route file and repository have a TODO comment. This must be addressed before multi-tenant/production deployment.

## Test command

```
pnpm --filter @workspace/api-server run test:ai-systems
```
32 tests covering: create, validation (missing name, invalid status/eu_nexus), list, filter by status/role, get by id, 404 for unknown, PATCH partial update, PATCH validation, DELETE, double-delete 404.

## DB fields (ai_systems table)

id, name, owner, description, status, eu_nexus, role, risk_tier, legal_basis, assessment_id, obligations_assessed (INTEGER 0/1), obligations_note, next_review, review_trigger, created_at, updated_at

**Why:** Uses INTEGER for boolean (better-sqlite3 pattern used everywhere else in this project). The repository maps 0/1 → boolean on read.

## Scope limits (not yet implemented)

Per spec: no evidence capture, no readiness/gap assessment, no action plans, no report export, no payments, no LLM calls, no UI redesign. Next phase to be approved by user.
