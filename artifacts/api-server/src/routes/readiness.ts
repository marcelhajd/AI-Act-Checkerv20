/**
 * Readiness routes — protected, require authentication.
 *
 * POST   /api/readiness/bootstrap/:ai_system_id  — create default rows for all 12 areas (idempotent)
 * GET    /api/readiness?ai_system_id=             — list by AI system
 * PATCH  /api/readiness/:id                       — partial update
 * DELETE /api/readiness/:id                       — delete
 */

import { Router, type IRouter, type Request, type Response } from "express";
import {
  listReadinessChecks,
  updateReadinessCheck,
  deleteReadinessCheck,
  bootstrapReadinessChecks,
} from "../db/readiness.js";

const router: IRouter = Router();

// POST /api/readiness/bootstrap/:ai_system_id
// Must be registered BEFORE /readiness/:id to avoid :id matching "bootstrap"
router.post("/readiness/bootstrap/:ai_system_id", (req: Request, res: Response) => {
  const aiSystemId = req.params["ai_system_id"] as string;
  if (!aiSystemId) {
    res.status(400).json({ error: "ai_system_id is required" });
    return;
  }
  try {
    const checks = bootstrapReadinessChecks(aiSystemId);
    res.status(201).json({ total: checks.length, checks });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    res.status(500).json({ error: msg });
  }
});

// GET /api/readiness?ai_system_id=
router.get("/readiness", (req: Request, res: Response) => {
  const aiSystemId = req.query["ai_system_id"];
  if (!aiSystemId || typeof aiSystemId !== "string") {
    res.status(400).json({ error: "ai_system_id query parameter is required" });
    return;
  }
  const checks = listReadinessChecks(aiSystemId);
  res.json({ total: checks.length, checks });
});

// PATCH /api/readiness/:id
router.patch("/readiness/:id", (req: Request, res: Response) => {
  try {
    const updated = updateReadinessCheck(req.params["id"] as string, req.body);
    if (!updated) {
      res.status(404).json({ error: "Readiness check not found" });
      return;
    }
    res.json(updated);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    res.status(400).json({ error: msg });
  }
});

// DELETE /api/readiness/:id
router.delete("/readiness/:id", (req: Request, res: Response) => {
  const deleted = deleteReadinessCheck(req.params["id"] as string);
  if (!deleted) {
    res.status(404).json({ error: "Readiness check not found" });
    return;
  }
  res.status(204).end();
});

export default router;
