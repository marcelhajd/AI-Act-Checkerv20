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
- `src/lib/pdfExport.ts` — jsPDF-based PDF generation (fully refactored with helpers)
- `src/lib/storage.ts` — LocalStorage persistence
- `src/types/index.ts` — Shared types for all entities

**Results features:**
- Role classification: Provider / Deployer / Importer / Distributor
- Risk category: Prohibited / High / Limited / Minimal
- Classification confidence % (based on key questions answered)
- Readiness scores: Implementation, Evidence Completeness, Ownership Coverage
- Prioritised control checklist filtered by role + risk
- Compliance gap analysis with evidence/owner tracking
- Full explanation trace (triggered rules with article references)
- Professional PDF report with all findings and LexRatio branding

### API Server (`artifacts/api-server`)
- **Type**: Node.js + Express 5 + TypeScript REST API
- **Preview path**: `/api`
- **Database**: SQLite at `artifacts/api-server/data/compliance.db`
- **Security**: 1mb request limit, env-configurable CORS (CORS_ORIGINS), graceful shutdown

**Endpoints:**
- `GET /api/healthz` — Health check
- `POST /api/assessments` — Create assessment (intake data)
- `POST /api/assessments/:id/answers` — Save questionnaire answers
- `POST /api/assessments/:id/evaluate` — Run rules engine, persist result atomically
- `GET /api/assessments/:id/result` — Fetch full evaluation result from DB
- `GET /api/assessments` — List all assessments
- `POST /api/sessions` — Save checker session
- `PUT /api/sessions/:id` — Upsert session
- `GET /api/sessions` — List sessions (limit/offset)
- `GET /api/sessions/:id` — Load session
- `DELETE /api/sessions/:id` — Delete session
- `POST /api/user-answers` / `PUT/GET/DELETE /api/user-answers/:id` — User answer blobs

**Database schema (SQLite):**
- `assessments` — intake data (company_name, sector, company_size, geography)
- `answers` — per-question answers linked to assessment
- `results` — evaluation outputs: role, risk_category, confidence, readiness scores, triggered_rules_json, applicable_controls_json, explanation_summary
- `gaps` — control gaps per assessment with evidence_available + owner_assigned columns
- `checker_sessions` — session payloads with label + schema_version
- `user_answers` — generic JSON answer blobs

**Key files:**
- `src/db/index.ts` — SQLite setup with schema + idempotent migrations
- `src/app.ts` — Express app: request limits, CORS, error middleware, 404 handler
- `src/index.ts` — Server entry: PORT validation (1–65535), graceful shutdown (SIGINT/SIGTERM)
- `src/lib/rules.ts` — Server-side rules engine (mirrors frontend logic)
- `src/data/controls.ts` — Controls library (25 controls)
- `src/routes/assessments.ts` — Assessment CRUD + evaluate endpoints
- `src/db/sessions.ts` — Session repository: saveSession, loadSession, listSessions, deleteSession
- `src/routes/sessions.ts` — Sessions REST endpoints (POST, PUT, GET, DELETE)
- `src/tests/rules.test.ts` — 7 rules engine unit tests (`pnpm test`)
- `src/tests/sessions.test.ts` — 28 persistence tests (`pnpm run test:sessions`)
- `src/tests/userAnswers.test.ts` — 21 user-answers persistence tests (`pnpm run test:user-answers`)
- `src/tests/evaluate.integration.test.ts` — 16 integration tests (`pnpm run test:integration`)

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `PORT=23917 BASE_PATH=/ pnpm --filter @workspace/eu-ai-checker run build` — build frontend
- `pnpm --filter @workspace/api-server run test` — 7 rules engine tests
- `pnpm --filter @workspace/api-server run test:sessions` — 28 session tests
- `pnpm --filter @workspace/api-server run test:user-answers` — 21 user-answers tests
- `pnpm --filter @workspace/api-server run test:integration` — 16 integration tests

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
