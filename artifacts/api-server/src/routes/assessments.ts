import { Router, type IRouter, type Request, type Response } from "express";
import { randomUUID } from "node:crypto";
import db from "../db/index.js";
import { evaluateAssessment } from "../lib/rules.js";
import type { IntakeData, QuestionAnswer } from "../types.js";

const router: IRouter = Router();

router.post("/assessments", (req: Request, res: Response) => {
  try {
    const { company_name = "", sector = "", company_size = "", geography = "", role_hint, use_case_summary } = req.body as {
      company_name?: string;
      sector?: string;
      company_size?: string;
      geography?: string;
      role_hint?: string;
      use_case_summary?: string;
    };

    const id = randomUUID();
    db.prepare(
      `INSERT INTO assessments (id, company_name, sector, company_size, geography, role_hint, use_case_summary)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(id, company_name, sector, company_size, geography, role_hint ?? null, use_case_summary ?? null);

    res.status(201).json({ id, company_name, sector, company_size, geography });
  } catch (err) {
    res.status(500).json({ error: "Failed to create assessment", detail: String(err) });
  }
});

router.post("/assessments/:id/answers", (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const assessment = db.prepare("SELECT id FROM assessments WHERE id = ?").get(id);
    if (!assessment) {
      res.status(404).json({ error: "Assessment not found" });
      return;
    }

    const answers = req.body as QuestionAnswer[];
    if (!Array.isArray(answers)) {
      res.status(400).json({ error: "Body must be an array of { question_id, value } objects" });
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

    res.json({ assessment_id: id, count: answers.length });
  } catch (err) {
    res.status(500).json({ error: "Failed to save answers", detail: String(err) });
  }
});

router.post("/assessments/:id/evaluate", (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    // Step 1: Validate assessment exists
    const assessment = db.prepare("SELECT * FROM assessments WHERE id = ?").get(id) as Record<string, string> | undefined;
    if (!assessment) {
      res.status(404).json({ error: "Assessment not found" });
      return;
    }

    // Step 2: Read latest answers
    const rawAnswers = db.prepare(
      "SELECT question_id, value FROM answers WHERE assessment_id = ?"
    ).all(id) as QuestionAnswer[];

    const intake: IntakeData = {
      company_name: assessment.company_name ?? "",
      sector: assessment.sector ?? "",
      company_size: assessment.company_size ?? "",
      geography: assessment.geography ?? "",
    };

    // Step 3: Run rules engine
    const result = evaluateAssessment(intake, rawAnswers);

    // Reserve a result_id for INSERT; on conflict the existing id is kept
    const resultId = randomUUID();
    const now = new Date().toISOString();

    // Steps 4–5: Upsert result + upsert gap rows — all in one transaction
    const upsertResult = db.prepare(`
      INSERT INTO results (
        id, assessment_id, role, risk_category, confidence, explanation_json,
        readiness_implementation, readiness_evidence, readiness_ownership,
        saved_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(assessment_id) DO UPDATE SET
        role                     = excluded.role,
        risk_category            = excluded.risk_category,
        confidence               = excluded.confidence,
        explanation_json         = excluded.explanation_json,
        readiness_implementation = excluded.readiness_implementation,
        readiness_evidence       = excluded.readiness_evidence,
        readiness_ownership      = excluded.readiness_ownership,
        updated_at               = excluded.updated_at
    `);

    const deleteGaps = db.prepare("DELETE FROM gaps WHERE assessment_id = ?");

    const insertGap = db.prepare(`
      INSERT INTO gaps (id, assessment_id, control_id, title, priority, legal_basis_stub, status)
      VALUES (?, ?, ?, ?, ?, ?, 'not_started')
      ON CONFLICT(assessment_id, control_id) DO UPDATE SET
        title           = excluded.title,
        priority        = excluded.priority,
        legal_basis_stub = excluded.legal_basis_stub
    `);

    // Execute everything atomically
    db.transaction(() => {
      upsertResult.run(
        resultId,
        id,
        result.role,
        result.risk_category,
        result.confidence,
        JSON.stringify({
          triggered_rules: result.triggered_rules,
          applicable_controls: result.applicable_controls,
          gaps: result.gaps,
          explanation_summary: result.explanation_summary,
        }),
        result.readiness_scores.implementation_readiness_pct,
        result.readiness_scores.evidence_completeness_pct,
        result.readiness_scores.ownership_coverage_pct,
        now,
        now,
      );

      // Clear old gaps and insert fresh ones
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

    // Fetch the persisted result_id (handles ON CONFLICT where existing id is kept)
    const saved = db.prepare("SELECT id FROM results WHERE assessment_id = ?").get(id) as { id: string } | undefined;
    const persistedResultId = saved?.id ?? resultId;

    res.json({
      result_id: persistedResultId,
      saved_at: now,
      ...result,
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to evaluate assessment", detail: String(err) });
  }
});

router.get("/assessments/:id/result", (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const assessment = db.prepare("SELECT * FROM assessments WHERE id = ?").get(id) as Record<string, string> | undefined;
    if (!assessment) {
      res.status(404).json({ error: "Assessment not found" });
      return;
    }

    const result = db.prepare("SELECT * FROM results WHERE assessment_id = ?").get(id) as Record<string, unknown> | undefined;
    if (!result) {
      res.status(404).json({ error: "Result not found. Run /evaluate first." });
      return;
    }

    const explanationData = typeof result.explanation_json === "string"
      ? JSON.parse(result.explanation_json)
      : {};

    const answers = db.prepare("SELECT question_id, value FROM answers WHERE assessment_id = ?").all(id) as QuestionAnswer[];

    const gaps = db.prepare("SELECT control_id, title, priority, legal_basis_stub, status FROM gaps WHERE assessment_id = ? ORDER BY priority ASC").all(id);

    res.json({
      result_id: result.id,
      assessment_id: id,
      company_name: assessment.company_name,
      sector: assessment.sector,
      role: result.role,
      risk_category: result.risk_category,
      confidence: result.confidence,
      readiness_scores: {
        implementation_readiness_pct: result.readiness_implementation,
        evidence_completeness_pct: result.readiness_evidence,
        ownership_coverage_pct: result.readiness_ownership,
      },
      saved_at: result.saved_at ?? result.created_at,
      updated_at: result.updated_at ?? result.created_at,
      ...explanationData,
      answers,
      persisted_gaps: gaps,
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch result", detail: String(err) });
  }
});

router.get("/assessments", (_req: Request, res: Response) => {
  try {
    const rows = db.prepare(`
      SELECT a.id, a.company_name, a.sector, a.company_size, a.created_at,
             r.id AS result_id,
             r.role, r.risk_category, r.confidence,
             r.readiness_implementation, r.readiness_evidence, r.readiness_ownership,
             r.updated_at
      FROM assessments a
      LEFT JOIN results r ON r.assessment_id = a.id
      ORDER BY a.created_at DESC
      LIMIT 100
    `).all();
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: "Failed to list assessments", detail: String(err) });
  }
});

export default router;
