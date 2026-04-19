# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Artifacts

### EU AI Act Compliance Checker (`artifacts/eu-ai-checker`)
- **Type**: React + Vite web app (frontend-only, no backend)
- **Preview path**: `/` (root)
- **Brand**: LexRatio (lexratio.eu)
- **Purpose**: 10-module wizard for assessing EU AI Act (Regulation 2024/1689) compliance
- **Features**:
  - 10-step compliance wizard with Yes/Partial/No/Unsure answers
  - Module 1: AI System Classification with risk level banner
  - Modules 2–10: Risk management, data governance, technical documentation, logging, transparency, human oversight, robustness, conformity assessment, post-market monitoring
  - Left sidebar navigation on desktop (module names + checkmarks)
  - Mobile progress bar (Step X of 10)
  - Article reference tooltips (ℹ icon) per checklist item
  - "Why does this matter?" expandable section per module
  - LocalStorage persistence for resuming assessments
  - Results dashboard: overall %, per-module scores with colour-coded progress bars
  - Gap summary grouped by module with article references
  - PDF report export via jsPDF CDN (loaded on demand)
  - CTA to lexratio.eu consultation booking

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally
- `pnpm --filter @workspace/eu-ai-checker run dev` — run the compliance checker app

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
