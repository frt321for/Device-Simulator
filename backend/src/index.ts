import "dotenv/config";
import { loadConfig, summarizeConfig } from "./config/index.js";
import { createApp } from "./app.js";
import { logEvent, logger } from "./logger/index.js";
import { createDatabase } from "./db/index.js";

async function main() {
  // Load and validate configuration
  const config = loadConfig();
  console.log(summarizeConfig(config));
  logEvent("config_loaded", { config: summarizeConfig(config) });

  // Initialize database
  const dbManager = createDatabase(config);
  logEvent("db_ready", { dbPath: config.dbPath });

  // Create and start Express app
  const app = createApp(config, dbManager);

  app.listen(config.port, config.host, () => {
    logEvent("app_ready", {
      url: `http://${config.host}:${config.port}`,
      healthUrl: `http://${config.host}:${config.port}/api/health`,
      debugUrl: `http://${config.host}:${config.port}/debug.html`,
    });
    console.log(`\n✅ Server running at http://${config.host}:${config.port}`);
    console.log(`🏥 Health check: http://${config.host}:${config.port}/api/health`);
    console.log(`🐛 Debug page: http://${config.host}:${config.port}/debug.html\n`);
  });

  // Graceful shutdown
  process.on("SIGINT", () => {
    logger.info("Shutting down...");
    dbManager.close();
    process.exit(0);
  });
}

main().catch((err) => {
  logger.fatal({ err: err.message, stack: err.stack }, "Fatal error starting application");
  process.exit(1);
});
