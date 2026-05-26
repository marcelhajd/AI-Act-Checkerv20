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
import { batchReadinessScores } from "../db/readiness.js";
import db from "../db/index.js";
const router: IRouter = Router();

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
// ?include_readiness_score=true adds readiness_score, readiness_missing_count,
// readiness_high_gap_count, readiness_critical_gap_count to each system.
router.get("/ai-systems", (req: Request, res: Response) => {
  try {
    const limit = Math.min(Number(req.query.limit ?? 50), 200);
    const offset = Number(req.query.offset ?? 0);
    const status = typeof req.query.status === "string" ? req.query.status : undefined;
    const role = typeof req.query.role === "string" ? req.query.role : undefined;
    const risk_tier = typeof req.query.risk_tier === "string" ? req.query.risk_tier : undefined;
    const includeReadiness = req.query["include_readiness_score"] === "true";

    const result = listAISystems({ status, role, risk_tier, limit, offset });

    if (!includeReadiness) {
      res.json(result);
      return;
    }

    const systemIds = result.systems.map((s) => s.id);
    const scoreMap = batchReadinessScores(systemIds);

    const systems = result.systems.map((s) => {
      const score = scoreMap.get(s.id);
      return {
        ...s,
        readiness_score: score?.readiness_score ?? null,
        readiness_missing_count: score?.readiness_missing_count ?? null,
        readiness_high_gap_count: score?.readiness_high_gap_count ?? null,
        readiness_critical_gap_count: score?.readiness_critical_gap_count ?? null,
      };
    });

    res.json({ ...result, systems });
  } catch (err) {
    res.status(500).json({ error: "Failed to list AI systems", detail: String(err) });
  }
});

// GET /api/ai-systems/:id/classification — fetch linked assessment/result for an AI system
router.get("/ai-systems/:id/classification", (req: Request, res: Response) => {
  try {
    const system = db.prepare("SELECT id, assessment_id FROM ai_systems WHERE id = ?").get(req.params.id) as
      | { id: string; assessment_id: string | null }
      | undefined;
    if (!system) {
      res.status(404).json({ error: "AI system not found" });
      return;
    }
    if (!system.assessment_id) {
      res.json({ ai_system_id: system.id, assessment_id: null, classified: false });
      return;
    }

    type ResultRow = {
      id: string;
      role: string;
      risk_category: string;
      confidence: number;
      explanation_summary: string;
      readiness_implementation: number;
      readiness_evidence: number;
      readiness_ownership: number;
      triggered_rules_json: string;
      saved_at: string;
      updated_at: string;
    };
    const result = db.prepare("SELECT * FROM results WHERE assessment_id = ?").get(system.assessment_id) as
      | ResultRow
      | undefined;
    if (!result) {
      res.json({ ai_system_id: system.id, assessment_id: system.assessment_id, classified: false });
      return;
    }

    type GapRow = {
      control_id: string;
      title: string;
      priority: string;
      legal_basis_stub: string;
      status: string;
      evidence_available: number;
      owner_assigned: number;
    };
    const gapRows = db.prepare(
      `SELECT control_id, title, priority, legal_basis_stub, status, evidence_available, owner_assigned
       FROM gaps WHERE assessment_id = ? ORDER BY priority ASC`
    ).all(system.assessment_id) as GapRow[];

    const triggeredRules = (() => {
      try { return JSON.parse(result.triggered_rules_json ?? "[]") as unknown[]; } catch { return []; }
    })();

    res.json({
      ai_system_id: system.id,
      assessment_id: system.assessment_id,
      classified: true,
      result_id: result.id,
      role: result.role,
      risk_category: result.risk_category,
      confidence: result.confidence,
      explanation_summary: result.explanation_summary ?? "",
      readiness_scores: {
        implementation_readiness_pct: result.readiness_implementation,
        evidence_completeness_pct: result.readiness_evidence,
        ownership_coverage_pct: result.readiness_ownership,
      },
      triggered_rules: triggeredRules,
      gaps: gapRows.map((g) => ({
        control_id: g.control_id,
        title: g.title,
        priority: g.priority,
        legal_basis_stub: g.legal_basis_stub,
        status: g.status,
        evidence_available: g.evidence_available === 1,
        owner_assigned: g.owner_assigned === 1,
      })),
      saved_at: result.saved_at ?? "",
      updated_at: result.updated_at ?? "",
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to load classification", detail: String(err) });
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
    const body = req.body as Record<string, unknown>;

    // Task 3 (Phase 10): validate assessment_id if being set to a non-null value
    if (body["assessment_id"] !== undefined && body["assessment_id"] !== null) {
      const aid = String(body["assessment_id"]);
      const assessment = db.prepare("SELECT id FROM assessments WHERE id = ?").get(aid);
      if (!assessment) {
        res.status(400).json({
          error: "Assessment not found",
          detail: `No assessment exists with ID: ${aid}`,
        });
        return;
      }
    }

    const system = updateAISystem(req.params.id, body);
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
