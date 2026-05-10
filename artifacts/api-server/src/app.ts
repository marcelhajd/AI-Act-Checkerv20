import express, { type Express, type Request, type Response, type NextFunction } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";

const app: Express = express();

// ── Request size limits ───────────────────────────────────────────────────────
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));

// ── CORS ─────────────────────────────────────────────────────────────────────
const rawOrigins = process.env["CORS_ORIGINS"];
const isProd = process.env["NODE_ENV"] === "production";

let corsOptions: cors.CorsOptions;
if (rawOrigins) {
  // Explicit allowlist always wins
  corsOptions = {
    origin: rawOrigins.split(",").map((o) => o.trim()),
    credentials: true,
  };
} else if (isProd) {
  // Production without an explicit list: do not reflect arbitrary origins
  corsOptions = { origin: false };
} else {
  // Development: allow all origins for easy local testing
  corsOptions = { origin: true, credentials: true };
}

app.use(cors(corsOptions));

// ── Request logging ───────────────────────────────────────────────────────────
app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);

// ── API routes ────────────────────────────────────────────────────────────────
app.use("/api", router);

// ── 404 handler for unknown /api routes ──────────────────────────────────────
app.use("/api", (_req: Request, res: Response) => {
  res.status(404).json({ message: "Not found" });
});

// ── Centralized error middleware ──────────────────────────────────────────────
// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const message = err instanceof Error ? err.message : String(err);
  logger.error({ err }, "Unhandled error");
  res.status(500).json({ message: "Internal server error", details: [message] });
});

export default app;
