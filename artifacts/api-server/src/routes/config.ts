import { Router, type IRouter, type Request, type Response } from "express";

const router: IRouter = Router();

// ── GET /config ───────────────────────────────────────────────────────────────
// Returns published domains from the REPLIT_DOMAINS env var so the frontend
// can discover and aggregate data from all environments.
router.get("/config", (_req: Request, res: Response) => {
  const raw = process.env["REPLIT_DOMAINS"] ?? "";
  const domains = raw.split(",").map((s) => s.trim()).filter(Boolean);
  res.json({ domains });
});

export default router;
