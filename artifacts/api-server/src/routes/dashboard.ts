import { Router, type IRouter, type Request, type Response } from "express";
import db from "../db/index.js";

const router: IRouter = Router();

// GET /api/dashboard/summary — aggregate workspace metrics
router.get("/dashboard/summary", (_req: Request, res: Response) => {
  try {
    // ── total systems ──────────────────────────────────────────────────────────
    const { count: total_systems } = db.prepare(
      "SELECT COUNT(*) as count FROM ai_systems"
    ).get() as { count: number };

    // ── by risk tier ──────────────────────────────────────────────────────────
    const riskRows = db.prepare(
      `SELECT COALESCE(NULLIF(risk_tier,''),'unknown') as tier, COUNT(*) as count
       FROM ai_systems GROUP BY tier`
    ).all() as { tier: string; count: number }[];
    const systems_by_risk_tier: Record<string, number> = {};
    for (const r of riskRows) systems_by_risk_tier[r.tier] = r.count;

    // ── by status ─────────────────────────────────────────────────────────────
    const statusRows = db.prepare(
      "SELECT status, COUNT(*) as count FROM ai_systems GROUP BY status"
    ).all() as { status: string; count: number }[];
    const systems_by_status: Record<string, number> = {};
    for (const r of statusRows) systems_by_status[r.status] = r.count;

    // ── by role ───────────────────────────────────────────────────────────────
    const roleRows = db.prepare(
      `SELECT COALESCE(NULLIF(role,''),'unknown') as role, COUNT(*) as count
       FROM ai_systems GROUP BY role`
    ).all() as { role: string; count: number }[];
    const systems_by_role: Record<string, number> = {};
    for (const r of roleRows) systems_by_role[r.role] = r.count;

    // ── average readiness score ───────────────────────────────────────────────
    // Same formula as batchReadinessScores: weighted score / total_non_na
    const avgRow = db.prepare(`
      SELECT AVG(CASE WHEN total_non_na > 0 THEN CAST(score_sum AS REAL) / total_non_na ELSE NULL END) as avg_score
      FROM (
        SELECT
          ai_system_id,
          COUNT(CASE WHEN maturity_level != 'NA_NOT_APPLICABLE' THEN 1 END) AS total_non_na,
          COALESCE(SUM(CASE
            WHEN maturity_level = 'L5_DOCUMENTED_IMPLEMENTED'             THEN 100
            WHEN maturity_level = 'L4_DOCUMENTED_IMPLEMENTATION_IN_PROGRESS' THEN 75
            WHEN maturity_level IN ('L3_DOCUMENTED_NOT_IMPLEMENTED','L6_IMPLEMENTED_NOT_DOCUMENTED') THEN 50
            WHEN maturity_level = 'L2_DOCUMENTATION_IN_PROGRESS'          THEN 25
            WHEN maturity_level = 'L1_NOT_DOCUMENTED_NOT_IMPLEMENTED'     THEN 0
            ELSE NULL
          END), 0) AS score_sum
        FROM readiness_checks
        GROUP BY ai_system_id
      )
    `).get() as { avg_score: number | null };
    const average_readiness_score = avgRow.avg_score !== null
      ? Math.round(avgRow.avg_score)
      : null;

    // ── systems without readiness ─────────────────────────────────────────────
    const { count: systems_without_readiness } = db.prepare(`
      SELECT COUNT(*) as count FROM ai_systems
      WHERE id NOT IN (SELECT DISTINCT ai_system_id FROM readiness_checks)
    `).get() as { count: number };

    // ── systems with critical gaps (P1 not at L5/NA) ──────────────────────────
    const { count: systems_with_critical_gaps } = db.prepare(`
      SELECT COUNT(DISTINCT ai_system_id) as count FROM readiness_checks
      WHERE priority = 'P1'
        AND maturity_level NOT IN ('L5_DOCUMENTED_IMPLEMENTED','NA_NOT_APPLICABLE')
    `).get() as { count: number };

    // ── systems with high gaps (P1 or P2 not at L5/NA) ────────────────────────
    const { count: systems_with_high_gaps } = db.prepare(`
      SELECT COUNT(DISTINCT ai_system_id) as count FROM readiness_checks
      WHERE priority IN ('P1','P2')
        AND maturity_level NOT IN ('L5_DOCUMENTED_IMPLEMENTED','NA_NOT_APPLICABLE')
    `).get() as { count: number };

    // ── open actions ─────────────────────────────────────────────────────────
    const { count: total_open_actions } = db.prepare(`
      SELECT COUNT(*) as count FROM action_items
      WHERE status NOT IN ('done','cancelled')
    `).get() as { count: number };

    // ── overdue actions ───────────────────────────────────────────────────────
    const { count: total_overdue_actions } = db.prepare(`
      SELECT COUNT(*) as count FROM action_items
      WHERE status NOT IN ('done','cancelled')
        AND due_date IS NOT NULL
        AND due_date < date('now')
    `).get() as { count: number };

    // ── evidence items ────────────────────────────────────────────────────────
    const { count: total_evidence_items } = db.prepare(
      "SELECT COUNT(*) as count FROM evidence_items"
    ).get() as { count: number };

    // ── systems needing review soon (within 30 days) ──────────────────────────
    const systems_needing_review_soon = db.prepare(`
      SELECT id, name, owner, risk_tier, role, status, next_review
      FROM ai_systems
      WHERE next_review IS NOT NULL
        AND next_review >= date('now')
        AND next_review <= date('now','+30 days')
      ORDER BY next_review ASC
      LIMIT 10
    `).all();

    // ── recent systems ────────────────────────────────────────────────────────
    const recent_systems = db.prepare(`
      SELECT id, name, owner, risk_tier, role, status, created_at
      FROM ai_systems
      ORDER BY created_at DESC
      LIMIT 5
    `).all();

    // ── top risk systems (prohibited / high) ──────────────────────────────────
    const top_risk_systems = db.prepare(`
      SELECT id, name, owner, risk_tier, role, status
      FROM ai_systems
      WHERE risk_tier IN ('prohibited','high')
      ORDER BY CASE WHEN risk_tier = 'prohibited' THEN 0 ELSE 1 END ASC, updated_at DESC
      LIMIT 10
    `).all();

    res.json({
      total_systems,
      systems_by_risk_tier,
      systems_by_status,
      systems_by_role,
      average_readiness_score,
      systems_without_readiness,
      systems_with_critical_gaps,
      systems_with_high_gaps,
      total_open_actions,
      total_overdue_actions,
      total_evidence_items,
      systems_needing_review_soon,
      recent_systems,
      top_risk_systems,
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to load dashboard summary", detail: String(err) });
  }
});

export default router;
