/**
 * AI Systems routes — protected by requireAuth middleware.
 *
 * TODO (auth): This uses MVP single-admin password auth. Replace with a proper
 * multi-user auth provider (Clerk, Supabase, Auth0) before multi-tenant use.
 */

import { Router, type IRouter, type Request, type Response } from "express";
import {
  createAISystem,
  getAISystem,
  listAISystems,
  updateAISystem,
  deleteAISystem,
} from "../db/aiSystems.js";
import { requireAuth } from "../lib/auth.js";

const router: IRouter = Router();

// Apply requireAuth to every route in this file
router.use(requireAuth);

// POST /api/ai-systems — create a new AI system record
router.post("/ai-systems", (req: Request, res: Response) => {
  try {
    const system = createAISystem(req.body);
    res.status(201).json(system);
  } catch (err) {
    const msg = String(err instanceof Error ? err.message : err);
    const status = msg.startsWith("Missing") || msg.startsWith("Invalid") || msg.startsWith("Request") ? 400 : 500;
    res.status(status).json({ error: "Failed to create AI system", detail: msg });
  }
});

// GET /api/ai-systems — list AI systems (optional filters: status, role, risk_tier)
router.get("/ai-systems", (req: Request, res: Response) => {
  try {
    const limit = Math.min(Number(req.query.limit ?? 50), 200);
    const offset = Number(req.query.offset ?? 0);
    const status = typeof req.query.status === "string" ? req.query.status : undefined;
    const role = typeof req.query.role === "string" ? req.query.role : undefined;
    const risk_tier = typeof req.query.risk_tier === "string" ? req.query.risk_tier : undefined;

    const result = listAISystems({ status, role, risk_tier, limit, offset });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: "Failed to list AI systems", detail: String(err) });
  }
});

// GET /api/ai-systems/:id — fetch a single AI system
router.get("/ai-systems/:id", (req: Request, res: Response) => {
  try {
    const system = getAISystem(req.params.id);
    if (!system) {
      res.status(404).json({ error: "AI system not found" });
      return;
    }
    res.json(system);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch AI system", detail: String(err) });
  }
});

// PATCH /api/ai-systems/:id — partial update of an AI system
router.patch("/ai-systems/:id", (req: Request, res: Response) => {
  try {
    const system = updateAISystem(req.params.id, req.body);
    if (!system) {
      res.status(404).json({ error: "AI system not found" });
      return;
    }
    res.json(system);
  } catch (err) {
    const msg = String(err instanceof Error ? err.message : err);
    const status = msg.startsWith("Invalid") || msg.startsWith("Request") ? 400 : 500;
    res.status(status).json({ error: "Failed to update AI system", detail: msg });
  }
});

// DELETE /api/ai-systems/:id — remove an AI system record
router.delete("/ai-systems/:id", (req: Request, res: Response) => {
  try {
    const deleted = deleteAISystem(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: "AI system not found" });
      return;
    }
    res.status(204).end();
  } catch (err) {
    res.status(500).json({ error: "Failed to delete AI system", detail: String(err) });
  }
});

export default router;
