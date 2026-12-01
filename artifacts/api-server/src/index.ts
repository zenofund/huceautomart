import app from "./app";
import { logger } from "./lib/logger";
import { pool } from "@workspace/db";

const rawPort = process.env["PORT"] ?? "3000";

const port = Number(rawPort);

if (!Number.isInteger(port) || port <= 0 || port > 65535) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

const server = app.listen(port, "0.0.0.0", (err) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }

  logger.info({ port }, "Server listening");
});

// Cloud Run sends SIGTERM before stopping an instance (deploys, scale-in).
// Drain in-flight requests and close the DB pool so we don't drop traffic or
// leave connections dangling against Neon.
let shuttingDown = false;
function shutdown(signal: NodeJS.Signals) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, "Shutting down");

  server.close(() => {
    pool
      .end()
      .then(() => process.exit(0))
      .catch((err) => {
        logger.error({ err }, "Error closing DB pool");
        process.exit(1);
      });
  });

  // Hard deadline so a stuck connection can't keep the instance alive.
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
