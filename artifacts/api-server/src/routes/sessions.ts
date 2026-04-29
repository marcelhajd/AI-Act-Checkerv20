import { Router, type IRouter, type Request, type Response } from "express";
import {
  saveSession,
  loadSession,
  listSessions,
  deleteSession,
  sessionCount,
} from "../db/sessions.js";

const router: IRouter = Router();

// POST /sessions — create a new session
router.post("/sessions", (req: Request, res: Response) => {
  try {
    const session = saveSession(req.body);
    res.status(201).json(session);
  } catch (err) {
    const msg = String(err instanceof Error ? err.message : err);
    const status = msg.startsWith("Missing") || msg.startsWith("Payload") || msg.includes("must") ? 400 : 500;
    res.status(status).json({ error: "Failed to save session", detail: msg });
  }
});

// PUT /sessions/:id — upsert an existing session (idempotent save)
router.put("/sessions/:id", (req: Request, res: Response) => {
  try {
    const session = saveSession(req.body, req.params.id);
    res.json(session);
  } catch (err) {
    const msg = String(err instanceof Error ? err.message : err);
    const status = msg.startsWith("Missing") || msg.startsWith("Payload") || msg.includes("must") ? 400 : 500;
    res.status(status).json({ error: "Failed to save session", detail: msg });
  }
});

// GET /sessions — list sessions (with pagination)
router.get("/sessions", (req: Request, res: Response) => {
  try {
    const limit = Math.min(Number(req.query.limit ?? 20), 100);
    const offset = Number(req.query.offset ?? 0);
    const sessions = listSessions(limit, offset);
    const total = sessionCount();
    res.json({ total, sessions });
  } catch (err) {
    res.status(500).json({ error: "Failed to list sessions", detail: String(err) });
  }
});

// GET /sessions/:id — load a single session
router.get("/sessions/:id", (req: Request, res: Response) => {
  try {
    const session = loadSession(req.params.id);
    if (!session) {
      res.status(404).json({ error: "Session not found" });
      return;
    }
    res.json(session);
  } catch (err) {
    res.status(500).json({ error: "Failed to load session", detail: String(err) });
  }
});

// DELETE /sessions/:id — remove a session
router.delete("/sessions/:id", (req: Request, res: Response) => {
  try {
    const deleted = deleteSession(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: "Session not found" });
      return;
    }
    res.status(204).end();
  } catch (err) {
    res.status(500).json({ error: "Failed to delete session", detail: String(err) });
  }
});

export default router;
