---
name: UX + Data Consistency Hardening — Phase 10
description: Six hardening tasks: recent assessment picker, protected preview, assessment_id validation, dashboard refresh, gap status bridge, SESSION_SECRET warning.
---

## Tasks implemented

### Task 1 — Assessment picker (GET /assessments/recent)
- New route in `assessments.ts`: `GET /assessments/recent` protected by `requireAuth`.
- Must be defined BEFORE `/assessments/:id/...` routes or Express captures "recent" as `:id`.
- Returns up to 20 (default, max 100) assessments with LEFT JOIN on results for evaluated status.
- Frontend: `LinkAssessmentModal.tsx` fetches `getRecentAssessments()` on mount, renders scrollable picker (max 220px). Clicking auto-validates immediately via `handleValidate(recent.assessment_id)`.
- `RecentAssessment` interface + `getRecentAssessments()` added to `api.ts`.

### Task 2 — Protected classification preview
- `GET /assessments/:id/classification-preview` now protected with `requireAuth` inline middleware.
- Public checker flow was NOT affected (it doesn't call this endpoint — only the workspace Link wizard does).
- **Critical:** dashboard.test.ts TC05/TC06/TC07 all call this endpoint — updated to send `Cookie: cookie` header after this change.

### Task 3 — Validate assessment_id on PATCH
- In `aiSystems.ts` PATCH handler, if `req.body.assessment_id` is a non-null string, verifies the assessment exists in the DB before calling `updateAISystem`.
- Returns 400 with `{ error: "Assessment not found", detail: "No assessment exists with ID: ..." }` if not found.
- Null (unlink) always allowed.

### Task 4 — Dashboard refresh
- `DashboardPage.tsx`: added `lastUpdated: Date | null` and `refreshing: boolean` state.
- `load(isRefresh=false)` — sets `refreshing` when called from the button, `loading` on initial load.
- Refresh button (top-right of title area) with spinning icon + "Refreshing…" label.
- "Updated HH:MM" timestamp shown below refresh button after first load.
- Spin animation via inline `style.animation`.

### Task 5 — Gap status bridge (ClassificationSection)
- When `cl.classified`, also fetches `listReadinessChecks(aiSystemId)`.
- Builds `readinessByArea: Map<RequirementArea, MaturityLevel>` from the checks.
- Builds `ARTICLE_TO_AREA: Record<string, RequirementArea>` by inverting `AREA_ARTICLE_REFS`.
- `parseArticles(stub)` regex: `/Art\.\s*\d+/g` — matches "Art. 9" from "Art. 9 (risk management)".
- `inferGapStatus()` maps: L5 → "Covered" (green), L4/L3/L6 → "In Progress" (amber), L2/L1 → "Open" (red), NA → "Not Applicable" (gray). Falls back to stored status if no readiness match.
- Table shows note "Progress inferred from readiness assessment" when readiness data is available.
- Stored gap status in DB is NOT modified — display only.

### Task 6 — SESSION_SECRET warning
- In `src/index.ts` (startup time): warns if `SESSION_SECRET === ADMIN_PASSWORD`.
- `app.ts` already handles the "both unset" case (logs warning + uses random secret).

## Test details
- `phase10.test.ts` (9 TCs): recent auth, recent fields, preview auth, preview with auth, non-existent assessment_id → 400, existing → 200, null unlink → 200, dashboard still works.
- `dashboard.test.ts` updated: TC05/TC06/TC07 now send cookie to the now-protected `/classification-preview` endpoint.
- Total: 308 tests (291 prior + 17 new).

## Valid enum values reminder (for tests)
- `company_size`: startup | sme | large | enterprise
- `geography`: eu_only | eu_plus | global | eu_importing
- `sector`: employment | education | healthcare | critical_infrastructure | law_enforcement | migration_border | judicial | finance | marketing | other (NOT "transport", NOT "medium")
