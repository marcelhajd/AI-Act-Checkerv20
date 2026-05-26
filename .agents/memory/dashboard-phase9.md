---
name: Dashboard + Linking Wizard — Phase 9+9b
description: Workspace dashboard with metrics, assessment preview endpoint, and Link Assessment wizard on SystemDetailPage.
---

## What was built

### Backend
- `GET /api/dashboard/summary` — protected (requireAuth). Aggregates: total_systems, systems_by_risk_tier, systems_by_status, systems_by_role, average_readiness_score, systems_without_readiness, systems_with_critical_gaps (P1 not L5/NA), systems_with_high_gaps (P1+P2 not L5/NA), total_open_actions (not done/cancelled), total_overdue_actions, total_evidence_items, systems_needing_review_soon (30-day window), recent_systems (5 latest), top_risk_systems (prohibited/high). Route: `artifacts/api-server/src/routes/dashboard.ts`.
- `GET /api/assessments/:id/classification-preview` — **NOT protected** (assessment IDs are UUIDs, data non-sensitive). Returns `{found, evaluated, assessment_id?, role?, risk_category?, confidence?, explanation_summary?}`. Added to `assessments.ts` BEFORE the warmup route.

### Frontend
- `DashboardPage.tsx` — new landing page for authenticated users. Nav tabs: Dashboard (active) | Inventory | New Assessment | Sign out. Shows 6 metric cards, 3 distribution bars (risk/status/role), attention list (prohibited/high + review-soon systems), review-soon banner, systems-without-readiness warning, recent systems list.
- `LinkAssessmentModal.tsx` — modal with UUID input, Validate button (calls `getAssessmentPreview()`), green/amber/red preview card, Link/Unlink/Cancel buttons. On link: calls `updateAISystem(id, {assessment_id})` then increments `classificationRefreshToken` on SystemDetailPage.
- `ClassificationSection.tsx` — added `refreshToken?: number` prop to useEffect deps.
- `SystemDetailPage.tsx` — added `showLinkModal` + `classificationRefreshToken` state. "Linked Assessment" section now always shows with "Link Assessment" / "Change" button that opens modal.
- `InventoryPage.tsx` — added `onDashboard` prop; Dashboard button in header nav.
- `App.tsx` — added `"dashboard"` screen, `handleGoToDashboard`, updated `handleLoginSuccess` to go to "dashboard" (was "inventory"). `DashboardPage` imported and rendered.
- `types/index.ts` — `Screen` union now includes `"dashboard"`.
- `api.ts` — added `DashboardSummary`, `DashboardSystemSummary`, `AssessmentPreview` interfaces; `getDashboardSummary()`, `getAssessmentPreview()` functions; added `assessment_id?: string | null` to `UpdateAISystemInput`.

## Key decisions
**Why:** `handleLoginSuccess` now goes to "dashboard" instead of "inventory" — dashboard is the authenticated home screen.
**How to apply:** If adding more protected screens, add nav buttons to DashboardPage and InventoryPage following the same pattern.

## Test quirks (for dashboard.test.ts)
- Uses flat top-level await pattern (same as classification.test.ts), NOT node:test describe/before — that pattern doesn't work correctly for sequential async setup.
- Valid enum values: `company_size` must be one of: `startup, sme, large, enterprise`. `geography` must be `eu_only, eu_plus, global, eu_importing`. `sector` must be one of the known list (does NOT include "transport" or "medium" company_size).
- `test:dashboard` script added to api-server package.json.

## Total tests: 291 (283 before + 8 new dashboard tests)
