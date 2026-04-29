# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: SQLite (better-sqlite3)
- **Validation**: Zod (`zod/v4`)
- **Build**: esbuild (ESM bundle)

## Artifacts

### EU AI Act Compliance Checker (`artifacts/eu-ai-checker`)
- **Type**: React 19 + Vite + TypeScript web app
- **Preview path**: `/` (root)
- **Brand**: LexRatio (lexratio.eu)
- **Purpose**: MVP AI Act compliance checker with adaptive questionnaire, deterministic rules engine, role/risk classification, and PDF report

**Application flow (3 steps):**
1. **Welcome screen** — Landing page with CTA
2. **Intake screen** — Company name, sector, company size, geography
3. **Questionnaire screen** — 18 adaptive questions with skip logic
4. **Results screen** — Role, risk category, confidence, readiness scores, checklist, gap analysis, triggered rules, PDF download

**Key files:**
- `src/data/questions.ts` — 18 adaptive questions with skip logic
- `src/data/controls.ts` — 25 compliance controls (P1/P2/P3 priority)
- `src/lib/rules.ts` — Deterministic rules engine (no LLM dependency)
- `src/lib/pdfExport.ts` — jsPDF-based PDF generation
- `src/lib/storage.ts` — LocalStorage persistence
- `src/types/index.ts` — Shared types for all entities

**Results features:**
- Role classification: Provider / Deployer / Importer / Distributor
- Risk category: Prohibited / High / Limited / Minimal
- Classification confidence % (based on key questions answered)
- Readiness scores: Implementation, Evidence Completeness, Ownership Coverage
- Prioritised control checklist filtered by role + risk
- Top 5 compliance gaps with required evidence
- Full explanation trace (triggered rules with article references)
- PDF report with all findings and LexRatio branding

### API Server (`artifacts/api-server`)
- **Type**: Node.js + Express 5 + TypeScript REST API
- **Preview path**: `/api`
- **Database**: SQLite at `artifacts/api-server/data/compliance.db`

**Endpoints:**
- `GET /api/healthz` — Health check
- `POST /api/assessments` — Create assessment (intake data)
- `POST /api/assessments/:id/answers` — Save questionnaire answers
- `POST /api/assessments/:id/evaluate` — Run rules engine, persist result
- `GET /api/assessments/:id/result` — Fetch evaluation result
- `GET /api/assessments` — List all assessments

**Key files:**
- `src/db/index.ts` — SQLite setup with schema migrations
- `src/lib/rules.ts` — Server-side rules engine (mirrors frontend logic)
- `src/data/controls.ts` — Controls library (25 controls)
- `src/routes/assessments.ts` — Assessment CRUD + evaluate endpoints
- `src/db/sessions.ts` — Session repository: saveSession, loadSession, listSessions, deleteSession, pruneOldSessions
- `src/routes/sessions.ts` — Sessions REST endpoints (POST, PUT, GET, DELETE)
- `src/tests/rules.test.ts` — 7 rules engine unit tests (`pnpm test`)
- `src/tests/sessions.test.ts` — 28 persistence tests: round-trip, upsert, delete, validation, edge cases (`pnpm run test:sessions`)
- `src/tests/evaluate.integration.test.ts` — 16 integration tests for evaluate→DB flow (`pnpm run test:integration`)

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm --filter @workspace/api-server run dev` — run API server locally
- `pnpm --filter @workspace/eu-ai-checker run dev` — run the compliance checker app
- `pnpm --filter @workspace/api-server run test` — run rules engine test cases

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
