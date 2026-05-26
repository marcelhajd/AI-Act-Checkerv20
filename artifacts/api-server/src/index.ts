import http from "node:http";
import app from "./app";
import { logger } from "./lib/logger";

// ── PORT validation ───────────────────────────────────────────────────────────
const rawPort = process.env["PORT"];

if (!rawPort) {
  logger.error("PORT environment variable is required but was not provided.");
  process.exit(1);
}

const port = Number(rawPort);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  logger.error({ rawPort }, `Invalid PORT value: "${rawPort}". Must be an integer between 1 and 65535.`);
  process.exit(1);
}

// ── SESSION_SECRET warning (Task 6, Phase 10) ─────────────────────────────────
const sessionSecret = process.env["SESSION_SECRET"];
const adminPassword = process.env["ADMIN_PASSWORD"];
if (sessionSecret && adminPassword && sessionSecret === adminPassword) {
  logger.warn(
    "SESSION_SECRET equals ADMIN_PASSWORD. " +
      "Use a separate, randomly generated value for SESSION_SECRET in production."
  );
}

// ── Server ────────────────────────────────────────────────────────────────────
const server = http.createServer(app);

server.listen(port, () => {
  logger.info({ port }, "Server listening");
});

server.on("error", (err) => {
  logger.error({ err }, "Server error");
  process.exit(1);
});

// ── Graceful shutdown ─────────────────────────────────────────────────────────
function shutdown(signal: string) {
  logger.info({ signal }, "Received shutdown signal, closing server...");
  server.close((err) => {
    if (err) {
      logger.error({ err }, "Error during server close");
      process.exit(1);
    }
    logger.info("Server closed cleanly");
    process.exit(0);
  });

  // Force exit after 10s if graceful close hangs
  setTimeout(() => {
    logger.warn("Forced exit after timeout");
    process.exit(1);
  }, 10_000).unref();
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
