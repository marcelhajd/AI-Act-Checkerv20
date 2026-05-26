import { Router, type IRouter, type Request, type Response } from "express";
import { randomUUID } from "node:crypto";
import db, { getDbStatusCounts } from "../db/index.js";
import { evaluateAssessment } from "@workspace/compliance-engine";
import { logger } from "../lib/logger.js";
import { requireAuth } from "../lib/auth.js";
import type { IntakeData, QuestionAnswer } from "@workspace/compliance-engine";

const router: IRouter = Router();

const VALID_SECTORS = new Set([
  "employment", "education", "healthcare", "critical_infrastructure",
  "law_enforcement", "migration_border", "judicial", "finance",
  "marketing", "other",
]);
const VALID_SIZES = new Set(["startup", "sme", "large", "enterprise"]);
const VALID_GEOGRAPHIES = new Set(["eu_only", "eu_plus", "global", "eu_importing"]);

// ── POST /assessments ─────────────────────────────────────────────────────────
router.post("/assessments", (req: Request, res: Response) => {
  try {
    const {
      company_name,
      sector,
      company_size,
      geography,
      role_hint,
      use_case_summary,
    } = req.body as {
      company_name?: string;
      sector?: string;
      company_size?: string;
      geography?: string;
      role_hint?: string;
      use_case_summary?: string;
    };

    // Trim all string inputs
    const trimmedName = (company_name ?? "").trim();
    const trimmedSector = (sector ?? "").trim();
    const trimmedSize = (company_size ?? "").trim();
    const trimmedGeo = (geography ?? "").trim();

    // Validate required fields against allowlists
    const details: string[] = [];
    if (!trimmedSector || !VALID_SECTORS.has(trimmedSector))
      details.push("sector must be one of: " + [...VALID_SECTORS].join(", "));
    if (!trimmedSize || !VALID_SIZES.has(trimmedSize))
      details.push("company_size must be one of: " + [...VALID_SIZES].join(", "));
    if (!trimmedGeo || !VALID_GEOGRAPHIES.has(trimmedGeo))
      details.push("geography must be one of: " + [...VALID_GEOGRAPHIES].join(", "));
    if (details.length > 0) {
      res.status(400).json({ message: "Invalid intake data", details });
      return;
    }

    // company_name is optional — store empty string when anonymous
    const id = randomUUID();
    db.prepare(
      `INSERT INTO assessments (id, company_name, sector, company_size, geography, role_hint, use_case_summary)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(id, trimmedName, trimmedSector, trimmedSize, trimmedGeo, role_hint ?? null, use_case_summary ?? null);

    logger.info({ route: "POST /assessments", assessment_id: id, sector: trimmedSector, company_size: trimmedSize, geography: trimmedGeo, db_counts: getDbStatusCounts() }, "Assessment created");

    res.status(201).json({ id, company_name: trimmedName, sector: trimmedSector, company_size: trimmedSize, geography: trimmedGeo });
  } catch (err) {
    res.status(500).json({ message: "Failed to create assessment", details: [String(err)] });
  }
});

// ── POST /assessments/:id/answers ─────────────────────────────────────────────
router.post("/assessments/:id/answers", (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const assessment = db.prepare("SELECT id FROM assessments WHERE id = ?").get(id);
    if (!assessment) {
      res.status(404).json({ message: "Assessment not found" });
      return;
    }

    const answers = req.body as QuestionAnswer[];
    if (!Array.isArray(answers)) {
      res.status(400).json({ message: "Body must be an array of { question_id, value } objects", details: [] });
      return;
    }

    const invalid = answers.filter(
      (a) => typeof a.question_id !== "string" || typeof a.value !== "string"
    );
    if (invalid.length > 0) {
      res.status(400).json({
        message: "Each answer must have question_id (string) and value (string)",
        details: invalid.map((_, i) => `answer[${i}] is invalid`),
      });
      return;
    }

    const deleteStmt = db.prepare("DELETE FROM answers WHERE assessment_id = ?");
    const insertStmt = db.prepare(
      "INSERT INTO answers (id, assessment_id, question_id, value) VALUES (?, ?, ?, ?)"
    );

    db.transaction((rows: QuestionAnswer[]) => {
      deleteStmt.run(id);
      for (const row of rows) {
        insertStmt.run(randomUUID(), id, row.question_id, row.value);
      }
    })(answers);

    logger.info({ route: "POST /assessments/:id/answers", assessment_id: id, answers_saved: answers.length, db_counts: getDbStatusCounts() }, "Answers saved");

    res.json({ assessment_id: id, count: answers.length });
  } catch (err) {
    res.status(500).json({ message: "Failed to save answers", details: [String(err)] });
  }
});

// ── POST /assessments/:id/evaluate ────────────────────────────────────────────
router.post("/assessments/:id/evaluate", (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const assessment = db.prepare("SELECT * FROM assessments WHERE id = ?").get(id) as Record<string, string> | undefined;
    if (!assessment) {
      res.status(404).json({ message: "Assessment not found" });
      return;
    }

    const rawAnswers = db.prepare(
      "SELECT question_id, value FROM answers WHERE assessment_id = ?"
    ).all(id) as QuestionAnswer[];

    const intake: IntakeData = {
      company_name: assessment.company_name ?? "",
      sector: assessment.sector ?? "",
      company_size: assessment.company_size ?? "",
      geography: assessment.geography ?? "",
    };

    const result = evaluateAssessment(intake, rawAnswers);

    const resultId = randomUUID();
    const now = new Date().toISOString();

    const upsertResult = db.prepare(`
      INSERT INTO results (
        id, assessment_id, role, risk_category, confidence, explanation_json,
        readiness_implementation, readiness_evidence, readiness_ownership,
        triggered_rules_json, applicable_controls_json, explanation_summary,
        saved_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(assessment_id) DO UPDATE SET
        role                      = excluded.role,
        risk_category             = excluded.risk_category,
        confidence                = excluded.confidence,
        explanation_json          = excluded.explanation_json,
        readiness_implementation  = excluded.readiness_implementation,
        readiness_evidence        = excluded.readiness_evidence,
        readiness_ownership       = excluded.readiness_ownership,
        triggered_rules_json      = excluded.triggered_rules_json,
        applicable_controls_json  = excluded.applicable_controls_json,
        explanation_summary       = excluded.explanation_summary,
        updated_at                = excluded.updated_at
    `);

    const deleteGaps = db.prepare("DELETE FROM gaps WHERE assessment_id = ?");

    const insertGap = db.prepare(`
      INSERT INTO gaps (id, assessment_id, control_id, title, priority, legal_basis_stub, status, evidence_available, owner_assigned)
      VALUES (?, ?, ?, ?, ?, ?, 'not_started', 0, 0)
      ON CONFLICT(assessment_id, control_id) DO UPDATE SET
        title            = excluded.title,
        priority         = excluded.priority,
        legal_basis_stub = excluded.legal_basis_stub
    `);

    db.transaction(() => {
      upsertResult.run(
        resultId,
        id,
        result.role,
        result.risk_category,
        result.confidence,
        JSON.stringify({ explanation_summary: result.explanation_summary }),
        result.readiness_scores.implementation_readiness_pct,
        result.readiness_scores.evidence_completeness_pct,
        result.readiness_scores.ownership_coverage_pct,
        JSON.stringify(result.triggered_rules),
        JSON.stringify(result.applicable_controls),
        result.explanation_summary,
        now,
        now,
      );

      deleteGaps.run(id);
      for (const gap of result.gaps) {
        insertGap.run(
          randomUUID(),
          id,
          gap.control.control_id,
          gap.control.title,
          gap.control.priority,
          gap.control.legal_basis_stub,
        );
      }
    })();

    const saved = db.prepare("SELECT id FROM results WHERE assessment_id = ?").get(id) as { id: string } | undefined;
    const persistedResultId = saved?.id ?? resultId;

    logger.info({ route: "POST /assessments/:id/evaluate", assessment_id: id, role: result.role, risk_category: result.risk_category, gaps_inserted: result.gaps.length, db_counts: getDbStatusCounts() }, "Assessment evaluated");

    res.json({
      result_id: persistedResultId,
      saved_at: now,
      ...result,
    });
  } catch (err) {
    res.status(500).json({ message: "Failed to evaluate assessment", details: [String(err)] });
  }
});

// ── GET /assessments/:id/result ───────────────────────────────────────────────
router.get("/assessments/:id/result", (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const assessment = db.prepare("SELECT * FROM assessments WHERE id = ?").get(id) as Record<string, string> | undefined;
    if (!assessment) {
      res.status(404).json({ message: "Assessment not found" });
      return;
    }

    const result = db.prepare("SELECT * FROM results WHERE assessment_id = ?").get(id) as Record<string, unknown> | undefined;
    if (!result) {
      res.status(404).json({ message: "Result not found. Run /evaluate first." });
      return;
    }

    const answers = db.prepare("SELECT question_id, value FROM answers WHERE assessment_id = ?").all(id) as QuestionAnswer[];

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
    ).all(id) as GapRow[];

    const triggeredRules = (() => {
      try { return JSON.parse(result.triggered_rules_json as string ?? "[]"); } catch { return []; }
    })();

    const applicableControls = (() => {
      try { return JSON.parse(result.applicable_controls_json as string ?? "[]"); } catch { return []; }
    })();

    res.json({
      result_id: result.id,
      assessment_id: id,
      intake: {
        company_name: assessment.company_name,
        sector: assessment.sector,
        company_size: assessment.company_size,
        geography: assessment.geography,
        email: assessment.email ?? null,
      },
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
      applicable_controls: applicableControls,
      gaps: gapRows.map((g) => ({
        control: {
          control_id: g.control_id,
          title: g.title,
          priority: g.priority,
          legal_basis_stub: g.legal_basis_stub,
          description: "",
          required_evidence_examples: [],
          roles: [],
          risk_levels: [],
        },
        status: g.status,
        evidence_available: g.evidence_available === 1,
        owner_assigned: g.owner_assigned === 1,
      })),
      answers,
      saved_at: result.saved_at ?? "",
      updated_at: result.updated_at ?? "",
    });
  } catch (err) {
    res.status(500).json({ message: "Failed to fetch result", details: [String(err)] });
  }
});

// ── PATCH /assessments/:id/email ─────────────────────────────────────────────
router.patch("/assessments/:id/email", (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { email } = req.body as { email?: string };

    if (!email || typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      res.status(400).json({ message: "A valid email address is required" });
      return;
    }

    const assessment = db.prepare("SELECT id FROM assessments WHERE id = ?").get(id);
    if (!assessment) {
      res.status(404).json({ message: "Assessment not found" });
      return;
    }

    db.prepare("UPDATE assessments SET email = ? WHERE id = ?").run(email.trim(), id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ message: "Failed to save email", details: [String(err)] });
  }
});

// ── DELETE /assessments/:id ───────────────────────────────────────────────────
router.delete("/assessments/:id", (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const assessment = db.prepare("SELECT id FROM assessments WHERE id = ?").get(id);
    if (!assessment) {
      res.status(404).json({ message: "Assessment not found" });
      return;
    }

    db.transaction(() => {
      db.prepare("DELETE FROM gaps WHERE assessment_id = ?").run(id);
      db.prepare("DELETE FROM results WHERE assessment_id = ?").run(id);
      db.prepare("DELETE FROM answers WHERE assessment_id = ?").run(id);
      db.prepare("DELETE FROM assessments WHERE id = ?").run(id);
    })();

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ message: "Failed to delete assessment", details: [String(err)] });
  }
});

// ── GET /assessments/recent ───────────────────────────────────────────────────
// Protected: used by the workspace Link Assessment picker.
// Returns up to `limit` assessments (default 20) with evaluation status.
// Must be defined BEFORE /assessments/:id routes so "recent" is not captured as :id.
router.get("/assessments/recent", requireAuth, (req: Request, res: Response) => {
  try {
    const limit = Math.min(Number(req.query["limit"] ?? 20), 100);

    type RecentRow = {
      id: string;
      company_name: string;
      sector: string;
      company_size: string;
      created_at: string;
      role: string | null;
      risk_category: string | null;
      confidence: number | null;
      explanation_summary: string | null;
    };

    const rows = db.prepare(`
      SELECT a.id, a.company_name, a.sector, a.company_size, a.created_at,
             r.role, r.risk_category, r.confidence, r.explanation_summary
      FROM assessments a
      LEFT JOIN results r ON r.assessment_id = a.id
      ORDER BY a.created_at DESC
      LIMIT ?
    `).all(limit) as RecentRow[];

    res.json(rows.map((row) => ({
      assessment_id: row.id,
      company_name: row.company_name || null,
      sector: row.sector,
      company_size: row.company_size,
      created_at: row.created_at,
      evaluated: row.role !== null,
      role: row.role ?? null,
      risk_category: row.risk_category ?? null,
      confidence: row.confidence ?? null,
      explanation_summary: row.explanation_summary ?? null,
    })));
  } catch (err) {
    res.status(500).json({ message: "Failed to list recent assessments", details: [String(err)] });
  }
});

// ── GET /assessments ──────────────────────────────────────────────────────────
router.get("/assessments", (_req: Request, res: Response) => {
  try {
    const rows = db.prepare(`
      SELECT a.id, a.company_name, a.sector, a.company_size, a.geography, a.email, a.created_at,
             r.id AS result_id,
             r.role, r.risk_category, r.confidence,
             r.readiness_implementation, r.readiness_evidence, r.readiness_ownership,
             r.triggered_rules_json, r.applicable_controls_json,
             r.updated_at
      FROM assessments a
      LEFT JOIN results r ON r.assessment_id = a.id
      ORDER BY a.created_at DESC
      LIMIT 500
    `).all();
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: "Failed to list assessments", details: [String(err)] });
  }
});

// ── GET /assessments/:id/classification-preview ───────────────────────────────
// Used by the Link Assessment wizard (workspace) to preview before linking.
// Protected: endpoint is workspace-only; public checker flow does not use it.
router.get("/assessments/:id/classification-preview", requireAuth, (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const assessment = db.prepare("SELECT id FROM assessments WHERE id = ?").get(id);
    if (!assessment) {
      res.json({ found: false, evaluated: false });
      return;
    }

    type PreviewRow = {
      role: string;
      risk_category: string;
      confidence: number;
      explanation_summary: string;
    };
    const result = db.prepare(
      "SELECT role, risk_category, confidence, explanation_summary FROM results WHERE assessment_id = ?"
    ).get(id) as PreviewRow | undefined;

    if (!result) {
      res.json({ found: true, evaluated: false, assessment_id: id });
      return;
    }

    res.json({
      found: true,
      evaluated: true,
      assessment_id: id,
      role: result.role,
      risk_category: result.risk_category,
      confidence: result.confidence,
      explanation_summary: result.explanation_summary ?? "",
    });
  } catch (err) {
    res.status(500).json({ message: "Failed to fetch classification preview", details: [String(err)] });
  }
});

// ── GET /assessments/warmup ───────────────────────────────────────────────────
// Called by the dashboard keep-alive ping to prevent Autoscale cold starts
router.get("/warmup", (_req: Request, res: Response) => {
  try {
    const count = db.prepare("SELECT COUNT(*) as count FROM assessments").get() as { count: number };
    res.json({ status: "warm", assessments: count.count, ts: new Date().toISOString() });
  } catch (err) {
    res.status(500).json({ status: "error", detail: String(err) });
  }
});

export default router;
