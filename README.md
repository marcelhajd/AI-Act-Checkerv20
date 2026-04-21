# AI Act Compliance Checker

A full-stack MVP web application for assessing AI system compliance with EU Regulation 2024/1689 (the EU AI Act). Users answer guided questions about their AI use case and receive a role classification, risk category, tailored obligations checklist, gap analysis, and downloadable PDF report.

## Stack

- **Frontend**: React 19 + Vite + TypeScript (artifacts/eu-ai-checker)
- **Backend**: Node.js + Express 5 + TypeScript (artifacts/api-server)
- **Database**: SQLite via better-sqlite3
- **PDF**: jsPDF (browser-based generation)
- **Styling**: Tailwind CSS

## Features

- **3-step guided flow**: Organisation intake → 18 adaptive questions → Results
- **Deterministic rules engine** with full explanation trace (no LLM dependency)
- **Role classification**: Provider / Deployer / Importer / Distributor
- **Risk categorisation**: Prohibited / High / Limited / Minimal
- **25-control checklist** filtered by role + risk, prioritised P1/P2/P3
- **3 readiness scores**: Implementation, Evidence Completeness, Ownership Coverage
- **Triggered rules tab**: Shows exactly which rules fired and why
- **PDF report** with branding, role/risk result, checklist, gaps, and disclaimer
- **LocalStorage persistence** — resume assessment after page refresh
- **REST API** for persistence via SQLite

## Quick Start

### Frontend

```bash
cd artifacts/eu-ai-checker
pnpm install
pnpm dev
```

Runs at `http://localhost:<PORT>/`

### Backend API

```bash
cd artifacts/api-server
pnpm install
pnpm dev
```

Runs at `http://localhost:8080/api/`

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/healthz` | Health check |
| `POST` | `/api/assessments` | Create new assessment (intake data) |
| `POST` | `/api/assessments/:id/answers` | Save questionnaire answers |
| `POST` | `/api/assessments/:id/evaluate` | Run rules engine, persist result |
| `GET` | `/api/assessments/:id/result` | Fetch saved result |
| `GET` | `/api/assessments` | List all assessments |

### Example: Full evaluation flow

```bash
# 1. Create assessment
curl -X POST http://localhost:8080/api/assessments \
  -H 'Content-Type: application/json' \
  -d '{"company_name":"Acme AI","sector":"employment","company_size":"sme","geography":"eu_only"}'

# 2. Save answers
curl -X POST http://localhost:8080/api/assessments/<ID>/answers \
  -H 'Content-Type: application/json' \
  -d '[{"question_id":"role_hint","value":"deployer"},{"question_id":"ai_function","value":"automated_decision"},...]'

# 3. Evaluate
curl -X POST http://localhost:8080/api/assessments/<ID>/evaluate \
  -H 'Content-Type: application/json'

# 4. Fetch result
curl http://localhost:8080/api/assessments/<ID>/result
```

## Running Tests

### Unit tests — rules engine (no server required)

7 deterministic test cases covering all risk categories:

```bash
cd artifacts/api-server
pnpm test
```

### Integration tests — View Results → DB persistence (requires running server)

9 assertions covering the full "View Results" click flow:

```bash
cd artifacts/api-server
pnpm run test:integration
```

Tests verify:
1. `POST /evaluate` returns `result_id`, role, risk, confidence, `saved_at`, and gaps
2. `GET /result` confirms the result was actually persisted in SQLite
3. Multiple clicks on "View Results" produce exactly **one** result row (upsert, no duplicates)
4. `GET /assessments` list shows a single row with the correct `result_id`

## Database

SQLite database is stored at `artifacts/api-server/data/compliance.db` and is created automatically on first run.

Tables:
- `assessments` — Company/org intake data
- `answers` — Questionnaire answers per assessment
- `results` — Evaluation results (role, risk, readiness scores, explanation JSON)

## Controls Library

25 controls defined in `artifacts/eu-ai-checker/src/data/controls.ts` (and mirrored in the backend). Each control has:
- `control_id` — Unique identifier (C001–C025)
- `title` — Control name
- `description` — What the control requires
- `legal_basis_stub` — Relevant AI Act article
- `roles` — Applicable roles (provider/deployer/importer/distributor)
- `risk_levels` — Applicable risk categories
- `required_evidence_examples` — Evidence that should be in place
- `priority` — P1 (mandatory), P2 (important), P3 (recommended)

## Disclaimer

This tool provides informational compliance support only and does not constitute legal advice. For a comprehensive legal assessment, consult a qualified EU AI Act practitioner.

---

## Next Steps (v2)

- **Authentication & team workspaces** — Multi-user accounts with role-based access to assessments
- **Sector benchmarking panel** — Compare readiness scores to anonymised averages by sector and company size
- **Gap remediation workflow** — Assign owners, set deadlines, and track control implementation progress
- **Evidence upload** — Attach supporting documents to each control gap
- **Scheduled re-assessments** — Automated reminders to repeat assessments as the AI system evolves
- **GPAI systemic risk module** — Extended evaluation for GPAI models above 10^25 FLOPS
- **Multi-language support** — Localised versions for DE, FR, ES, IT, PL markets
- **Notified Body readiness report** — Pre-assessment package formatted for Notified Body submission
