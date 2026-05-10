import { Router, type IRouter, type Request, type Response } from "express";
import { DB_PATH, getDbStatusCounts } from "../db/index.js";

const router: IRouter = Router();

// ── GET /debug/db-status ──────────────────────────────────────────────────────
router.get("/debug/db-status", (_req: Request, res: Response) => {
  try {
    const counts = getDbStatusCounts();
    res.json({
      ok: true,
      db_path: DB_PATH,
      counts,
      now: new Date().toISOString(),
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: String(err) });
  }
});

export default router;
