/**
 * Evidence routes — protected, require authentication.
 *
 * POST   /api/evidence                  — create evidence item
 * GET    /api/evidence?ai_system_id=    — list by AI system
 * GET    /api/evidence/:id              — get one
 * PATCH  /api/evidence/:id             — partial update
 * DELETE /api/evidence/:id             — delete
 */

import { Router, type IRouter, type Request, type Response } from "express";
import {
  createEvidence,
  getEvidence,
  listEvidence,
  updateEvidence,
  deleteEvidence,
} from "../db/evidence.js";

const router: IRouter = Router();

// POST /api/evidence
router.post("/evidence", (req: Request, res: Response) => {
  try {
    const item = createEvidence(req.body);
    res.status(201).json(item);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    res.status(400).json({ error: msg });
  }
});

// GET /api/evidence?ai_system_id=
router.get("/evidence", (req: Request, res: Response) => {
  const aiSystemId = req.query["ai_system_id"];
  if (!aiSystemId || typeof aiSystemId !== "string") {
    res.status(400).json({ error: "ai_system_id query parameter is required" });
    return;
  }
  const items = listEvidence(aiSystemId);
  res.json({ total: items.length, items });
});

// GET /api/evidence/:id
router.get("/evidence/:id", (req: Request, res: Response) => {
  const item = getEvidence(req.params["id"] as string);
  if (!item) {
    res.status(404).json({ error: "Evidence item not found" });
    return;
  }
  res.json(item);
});

// PATCH /api/evidence/:id
router.patch("/evidence/:id", (req: Request, res: Response) => {
  try {
    const updated = updateEvidence(req.params["id"] as string, req.body);
    if (!updated) {
      res.status(404).json({ error: "Evidence item not found" });
      return;
    }
    res.json(updated);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    res.status(400).json({ error: msg });
  }
});

// DELETE /api/evidence/:id
router.delete("/evidence/:id", (req: Request, res: Response) => {
  const deleted = deleteEvidence(req.params["id"] as string);
  if (!deleted) {
    res.status(404).json({ error: "Evidence item not found" });
    return;
  }
  res.status(204).end();
});

export default router;
