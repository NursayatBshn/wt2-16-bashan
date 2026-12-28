import "dotenv/config";
import app from "./app.js";
import { closePool } from "./db/pool.js";

const PORT = process.env.PORT || 3000;

const server = app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});

let isShuttingDown = false;

async function shutdown(signal) {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log(`\nReceived ${signal}. Closing HTTP server and DB pool...`);

  server.close(async (serverErr) => {
    if (serverErr) {
      console.error("Error closing HTTP server:", serverErr);
    }

    try {
      await closePool();
      console.log("PostgreSQL pool closed cleanly.");
      process.exit(serverErr ? 1 : 0);
    } catch (dbErr) {
      console.error("Error closing PostgreSQL pool:", dbErr);
      process.exit(1);
    }
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
