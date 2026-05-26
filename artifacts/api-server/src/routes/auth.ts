/**
 * Auth routes — MVP single-admin password authentication.
 *
 * POST /api/auth/login  — verifies ADMIN_PASSWORD, issues HTTP-only signed cookie
 *   Rate-limited: max 10 requests per 15 minutes per IP (failed or not).
 * POST /api/auth/logout — clears session cookie and removes token from store
 * GET  /api/auth/me     — returns { authenticated: boolean }
 *
 * SESSION_SECRET should be set as a separate environment variable from
 * ADMIN_PASSWORD for strict credential separation. If SESSION_SECRET is not
 * set, ADMIN_PASSWORD is used as a fallback (acceptable for MVP single-admin).
 *
 * TODO (auth): Replace with a proper multi-user auth provider (Clerk, Supabase,
 * Auth0) if the workspace ever needs per-user accounts.
 */

import { Router, type IRouter, type Request, type Response } from "express";
import { rateLimit } from "express-rate-limit";
import {
  checkPassword,
  generateSessionToken,
  addSession,
  removeSession,
  isAuthConfigured,
  isValidSession,
  SESSION_COOKIE,
} from "../lib/auth.js";

const router: IRouter = Router();

const COOKIE_OPTIONS = {
  httpOnly: true,
  signed: true,
  sameSite: "lax" as const,
  secure: process.env["NODE_ENV"] === "production",
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
};

// Rate limiter: max 10 login attempts per IP per 15-minute window.
// Applies only to POST /api/auth/login — does not affect any other route.
// Loopback IPs (127.0.0.1, ::1) are skipped so automated tests don't trip the limit.
const LOOPBACK = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);
const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 10,
  standardHeaders: true,  // Return rate limit info in RateLimit-* headers
  legacyHeaders: false,
  message: { error: "Too many login attempts. Please try again later." },
  skipSuccessfulRequests: false, // Count all requests, successful or not
  skip: (req) => LOOPBACK.has(req.ip ?? ""),
});

// POST /api/auth/login
router.post("/auth/login", loginRateLimiter, (req: Request, res: Response) => {
  if (!isAuthConfigured()) {
    res.status(503).json({
      error: "Auth not configured",
      detail: "ADMIN_PASSWORD environment variable is not set.",
    });
    return;
  }

  const body = req.body as { password?: unknown };
  if (typeof body.password !== "string" || !body.password) {
    res.status(400).json({ error: "password field is required" });
    return;
  }

  if (!checkPassword(body.password)) {
    res.status(401).json({ error: "Invalid password" });
    return;
  }

  const token = generateSessionToken();
  addSession(token);
  res.cookie(SESSION_COOKIE, token, COOKIE_OPTIONS);
  res.json({ ok: true });
});

// POST /api/auth/logout
router.post("/auth/logout", (req: Request, res: Response) => {
  const cookies = req.signedCookies as Record<string, string>;
  const token = cookies[SESSION_COOKIE];
  if (token) removeSession(token);
  res.clearCookie(SESSION_COOKIE);
  res.json({ ok: true });
});

// GET /api/auth/me — check current session status
router.get("/auth/me", (req: Request, res: Response) => {
  const cookies = req.signedCookies as Record<string, string>;
  const token = cookies[SESSION_COOKIE];
  const authenticated = Boolean(
    isAuthConfigured() && token && isValidSession(token)
  );
  res.json({ authenticated });
});

export default router;
