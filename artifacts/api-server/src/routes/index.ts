import { Router, type IRouter } from "express";
import healthRouter from "./health.js";
import assessmentsRouter from "./assessments.js";
import sessionsRouter from "./sessions.js";
import userAnswersRouter from "./userAnswers.js";
import configRouter from "./config.js";
import debugRouter from "./debug.js";
import aiSystemsRouter from "./aiSystems.js";
import authRouter from "./auth.js";
import evidenceRouter from "./evidence.js";
import readinessRouter from "./readiness.js";
import actionItemsRouter from "./actionItems.js";
import dashboardRouter from "./dashboard.js";
import { requireAuth } from "../lib/auth.js";

const router: IRouter = Router();

router.use(healthRouter);
router.use(configRouter);
router.use(authRouter);
router.use(assessmentsRouter);
router.use(sessionsRouter);
router.use(userAnswersRouter);
// Path-scoped auth guards — only run requireAuth for matching prefixes
router.use("/ai-systems", requireAuth);
router.use(aiSystemsRouter);
router.use("/evidence", requireAuth);
router.use(evidenceRouter);
router.use("/readiness", requireAuth);
router.use(readinessRouter);
router.use("/action-items", requireAuth);
router.use(actionItemsRouter);
router.use("/dashboard", requireAuth);
router.use(dashboardRouter);
router.use(debugRouter);

export default router;
