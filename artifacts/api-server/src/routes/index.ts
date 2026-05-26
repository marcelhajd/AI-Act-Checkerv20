import { Router, type IRouter } from "express";
import healthRouter from "./health.js";
import assessmentsRouter from "./assessments.js";
import sessionsRouter from "./sessions.js";
import userAnswersRouter from "./userAnswers.js";
import configRouter from "./config.js";
import debugRouter from "./debug.js";
import aiSystemsRouter from "./aiSystems.js";
import authRouter from "./auth.js";

const router: IRouter = Router();

router.use(healthRouter);
router.use(configRouter);
router.use(authRouter);
router.use(assessmentsRouter);
router.use(sessionsRouter);
router.use(userAnswersRouter);
router.use(aiSystemsRouter);
router.use(debugRouter);

export default router;
