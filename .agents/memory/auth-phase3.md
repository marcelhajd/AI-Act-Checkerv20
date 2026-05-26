---
name: Auth — Phase 3
description: MVP single-admin authentication implementation details and key decisions.
---

## Rule

Auth is MVP single-admin: one password from `ADMIN_PASSWORD` env var, in-memory session token Set (cleared on restart), HTTP-only signed cookie.

**Why:** No multi-user requirement at time of Phase 3. Any future multi-user need requires replacing with Clerk/Supabase/Auth0. Both auth.ts files carry explicit TODO comments to this effect.

## Protected routes

All `/api/ai-systems/*` routes — `router.use(requireAuth)` at the top of `routes/aiSystems.ts`.

Public routes are untouched: `/api/assessments`, `/api/sessions`, `/api/user-answers`, `/api/healthz`, `/api/config`, `/api/debug`, `/api/auth/*`.

## Session secret resolution order

1. `SESSION_SECRET` env var
2. `ADMIN_PASSWORD` env var (fallback — also a secret, acceptable for MVP)
3. Random per-process value (dev only, logs a warning, sessions lost on restart)

**Why:** Avoids requiring a separate secret in simple deployments while still signing cookies.

## Cookie details

Name: `ws_session`. HTTP-only, signed, `sameSite: lax`, `secure` in production, 7-day maxAge. Signed cookie comparison is type-safe — cast `req.signedCookies` as `Record<string, string>`, check `!token` (falsy covers both absence and cookie-parser's tampered-cookie behaviour).

**Why:** `req.signedCookies` is typed as `Record<string, string>` in cookie-parser types. Do NOT compare `token === false` — TypeScript correctly rejects this as an unintentional comparison.

## Test pattern for auth-protected test suites

Any test suite hitting `/api/ai-systems` must authenticate first:
1. Call `POST /api/auth/login` with `ADMIN_PASSWORD` from env
2. Extract the `ws_session=...` cookie from `Set-Cookie` header (split on `;`, take index 0)
3. Pass that cookie string in `Cookie:` header on every subsequent request

Test scripts inherit `ADMIN_PASSWORD` from the shell/workflow environment (same value the server uses). Add `export {}` at top of test files to make them TypeScript modules (avoids global scope conflicts with other test files).

## ADMIN_PASSWORD env var

Set as a Replit Secret (shared environment). Both the API server process and `pnpm run test:*` scripts read it from `process.env["ADMIN_PASSWORD"]`.

## Startup warning

`warnIfUnconfigured()` is called during app startup (in `app.ts`). If `ADMIN_PASSWORD` is not set, all protected routes return 503 with a clear message — they do not silently fail or fall back to open access.
