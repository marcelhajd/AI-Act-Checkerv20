import { Router } from "express";
import { randomUUID } from "node:crypto";
import {
  saveAnswers,
  loadAnswers,
  listAnswers,
  deleteAnswers,
} from "../db/userAnswers.js";

const router = Router();

// POST /api/user-answers — create with auto-generated id
router.post("/user-answers", (req, res) => {
  const { id, answers } = req.body as { id?: string; answers?: unknown };
  if (answers === undefined) {
    res.status(400).json({ error: "answers field is required" });
    return;
  }
  const recordId = id && typeof id === "string" && id.trim() ? id.trim() : randomUUID();
  try {
    const record = saveAnswers(recordId, answers);
    res.status(201).json(record);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "Save failed" });
  }
});

// PUT /api/user-answers/:id — upsert by id
router.put("/user-answers/:id", (req, res) => {
  const { id } = req.params;
  const { answers } = req.body as { answers?: unknown };
  if (answers === undefined) {
    res.status(400).json({ error: "answers field is required" });
    return;
  }
  try {
    const record = saveAnswers(id, answers);
    res.json(record);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "Save failed" });
  }
});

// GET /api/user-answers — list all (newest first)
router.get("/user-answers", (_req, res) => {
  res.json(listAnswers());
});

// GET /api/user-answers/:id — load single record
router.get("/user-answers/:id", (req, res) => {
  const record = loadAnswers(req.params.id);
  if (!record) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  res.json(record);
});

// DELETE /api/user-answers/:id — remove record
router.delete("/user-answers/:id", (req, res) => {
  const deleted = deleteAnswers(req.params.id);
  if (!deleted) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  res.status(204).end();
});

export default router;
