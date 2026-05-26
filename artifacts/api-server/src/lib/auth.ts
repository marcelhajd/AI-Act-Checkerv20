/**
 * MVP single-admin authentication.
 *
 * TODO (auth): This is a single-password, in-memory session store suitable for
 * a private workspace used by one administrator. Before making this multi-user
 * or publicly accessible, replace with a proper auth provider (Clerk, Supabase,
 * Auth0) and a persistent session store (Redis, DB-backed).
 *
 * Session tokens are lost on server restart — users will need to log in again.
 */

import { randomBytes, timingSafeEqual } from "node:crypto";
import type { Request, Response, NextFunction } from "express";
import { logger } from "./logger.js";

// ── Session store ─────────────────────────────────────────────────────────────
// In-memory Set of valid session tokens. Cleared on server restart.
const activeSessions = new Set<string>();

export function generateSessionToken(): string {
  return randomBytes(32).toString("hex");
}

export function addSession(token: string): void {
  activeSessions.add(token);
}

export function removeSession(token: string): void {
  activeSessions.delete(token);
}

export function isValidSession(token: string): boolean {
  return activeSessions.has(token);
}

export function activeSessionCount(): number {
  return activeSessions.size;
}

// ── Password verification ─────────────────────────────────────────────────────
// Uses timingSafeEqual to prevent timing attacks.
export function checkPassword(candidate: string): boolean {
  const adminPassword = process.env["ADMIN_PASSWORD"];
  if (!adminPassword) return false;
  try {
    const candidateBuf = Buffer.from(candidate, "utf8");
    const adminBuf = Buffer.from(adminPassword, "utf8");
    if (candidateBuf.byteLength !== adminBuf.byteLength) {
      // Perform a dummy comparison to keep timing constant
      timingSafeEqual(candidateBuf, candidateBuf);
      return false;
    }
    return timingSafeEqual(candidateBuf, adminBuf);
  } catch {
    return false;
  }
}

// ── Auth configuration check ──────────────────────────────────────────────────
export function isAuthConfigured(): boolean {
  return Boolean(process.env["ADMIN_PASSWORD"]);
}

// ── Startup warning ───────────────────────────────────────────────────────────
export function warnIfUnconfigured(): void {
  if (!isAuthConfigured()) {
    logger.warn(
      "ADMIN_PASSWORD environment variable is not set. " +
        "All /api/ai-systems routes will return 503 until it is configured."
    );
  }
}

// ── Cookie name ───────────────────────────────────────────────────────────────
export const SESSION_COOKIE = "ws_session";

// ── requireAuth middleware ────────────────────────────────────────────────────
export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  if (!isAuthConfigured()) {
    res.status(503).json({
      error: "Auth not configured",
      detail:
        "ADMIN_PASSWORD environment variable is not set. " +
        "Protected routes are unavailable until it is configured.",
    });
    return;
  }

  // cookie-parser populates req.signedCookies when cookies are signed.
  // A tampered / invalid cookie returns "" or is absent — both are falsy.
  const cookies = req.signedCookies as Record<string, string>;
  const token = cookies[SESSION_COOKIE];

  if (!token || !isValidSession(token)) {
    res.status(401).json({ error: "Unauthorised", detail: "Login required" });
    return;
  }

  next();
}
