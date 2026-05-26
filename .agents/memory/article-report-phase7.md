---
name: Article References + Report Export — Phase 5c + 7
description: AREA_ARTICLE_REFS metadata, article chips on readiness cards, ReportPage print-friendly HTML, window.print() PDF.
---

## Article References (Phase 5c)

`AREA_ARTICLE_REFS: Record<RequirementArea, ArticleRef>` added to `lib/api.ts`, immediately before `REQUIREMENT_AREA_LABELS`. Each entry has `{ articles: string[] }`.

ReadinessSection.tsx imports `AREA_ARTICLE_REFS` and renders each article as a small blue pill in the CheckCard collapsed header row, after the priority badge.

Disclaimer line added under the ReadinessSection heading: "Article references are a compliance aid — verify against current AI Act text."

## EvidenceStatus values

The actual EvidenceStatus type is: `"missing" | "planned" | "collected" | "reviewed" | "accepted" | "not_applicable"`. NOT draft/approved/expired. This distinction matters when building any UI that maps status → label/color.

## Report Page (Phase 7)

Single-file `src/pages/ReportPage.tsx` — no new backend routes needed; reuses all 4 existing protected APIs:
- `GET /api/ai-systems/:id`
- `GET /api/evidence?ai_system_id=`
- `GET /api/readiness?ai_system_id=`
- `GET /api/action-items?ai_system_id=`

**Navigation:** `Screen` type extended with `"report"`. App.tsx adds `handleViewReport` + `handleBackFromReport`. `SystemDetailPage` receives `onViewReport` prop and shows a "Report" button in the header (beside Edit). ReportPage `onBack` returns to `"system_detail"`.

**Print CSS:** Injected via a `<style>{PRINT_STYLE}</style>` JSX element (not useEffect). `@media print` hides `.no-print` elements (nav bar, print button) and removes box shadows. `@page { margin: 16mm 14mm; size: A4 portrait; }`.

**PDF export:** `window.print()` (browser Print → Save as PDF). jsPDF not used — report HTML is too rich for jsPDF without canvas rendering.

**Report sections:**
1. Cover (dark navy, LexRatio branding, system name, risk tier, date)
2. Executive Summary (8 metrics in a 4-col grid)
3. AI System Profile (all fields in 2-col grid)
4. Readiness Assessment (score overview + table with area, articles, maturity, priority, evidence, gap)
5. Evidence (status pills + table with title, type, owner, status, date)
6. Action Plan (status pills + table with title, priority, status, assignee, due date, area)
7. Disclaimer

## readiness/bootstrap response code

`POST /api/readiness/bootstrap/:ai_system_id` returns **201**, not 200. This is easy to get wrong in tests.

## Test coverage (47 tests)

TC01: 4 unauthenticated → 401 checks. TC02: empty-system all 4 APIs → 200 + empty arrays. TC03: bootstrap (→ 201) + create evidence + create action, then verify all lists return correct counts + readiness score in system list. TC04: all 12 areas returned. TC05: article refs defined for all 12 areas with correct article strings.
