/**
 * Action items routes — protected, require authentication.
 *
 * POST   /api/action-items                                — create action item
 * GET    /api/action-items?ai_system_id=                 — list by AI system
 * GET    /api/action-items/:id                           — get single item
 * PATCH  /api/action-items/:id                          — partial update
 * DELETE /api/action-items/:id                          — delete
 * POST   /api/action-items/generate-from-readiness/:id  — generate from readiness gaps (idempotent)
 */

import { Router, type IRouter, type Request, type Response } from "express";
import {
  createActionItem,
  getActionItem,
  listActionItems,
  updateActionItem,
  deleteActionItem,
  generateFromReadiness,
} from "../db/actionItems.js";

const router: IRouter = Router();

// POST /api/action-items/generate-from-readiness/:ai_system_id
// Must be before /:id route
router.post(
  "/action-items/generate-from-readiness/:ai_system_id",
  (req: Request, res: Response) => {
    const aiSystemId = req.params["ai_system_id"] as string;
    if (!aiSystemId) {
      res.status(400).json({ error: "ai_system_id is required" });
      return;
    }
    try {
      const created = generateFromReadiness(aiSystemId);
      res.status(201).json({ created: created.length, items: created });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      res.status(500).json({ error: msg });
    }
  },
);

// POST /api/action-items
router.post("/action-items", (req: Request, res: Response) => {
  try {
    const item = createActionItem(req.body);
    res.status(201).json(item);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    const status = msg.startsWith("Missing") || msg.startsWith("Invalid") ? 400 : 500;
    res.status(status).json({ error: msg });
  }
});

// GET /api/action-items?ai_system_id=
router.get("/action-items", (req: Request, res: Response) => {
  const aiSystemId = req.query["ai_system_id"];
  if (!aiSystemId || typeof aiSystemId !== "string") {
    res.status(400).json({ error: "ai_system_id query parameter is required" });
    return;
  }
  const items = listActionItems(aiSystemId);
  res.json({ total: items.length, items });
});

// GET /api/action-items/:id
router.get("/action-items/:id", (req: Request, res: Response) => {
  const item = getActionItem(req.params["id"] as string);
  if (!item) {
    res.status(404).json({ error: "Action item not found" });
    return;
  }
  res.json(item);
});

// PATCH /api/action-items/:id
router.patch("/action-items/:id", (req: Request, res: Response) => {
  try {
    const updated = updateActionItem(req.params["id"] as string, req.body);
    if (!updated) {
      res.status(404).json({ error: "Action item not found" });
      return;
    }
    res.json(updated);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    res.status(400).json({ error: msg });
  }
});

// DELETE /api/action-items/:id
router.delete("/action-items/:id", (req: Request, res: Response) => {
  const deleted = deleteActionItem(req.params["id"] as string);
  if (!deleted) {
    res.status(404).json({ error: "Action item not found" });
    return;
  }
  res.status(204).end();
});

export default router;
