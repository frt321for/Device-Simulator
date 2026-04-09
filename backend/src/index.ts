import "dotenv/config";
import { loadConfig, summarizeConfig } from "./config/index.js";
import { createApp } from "./app.js";
import { logEvent, logStructuredEvent, logger } from "./logger/index.js";
import { createDatabase } from "./db/index.js";
import { BrokerManager } from "./broker/index.js";

async function main() {
  // Load and validate configuration
  const config = loadConfig();
  console.log(summarizeConfig(config));
  logStructuredEvent("config_loaded", { config: summarizeConfig(config) });

  // Initialize database
  const dbManager = createDatabase(config);
  logStructuredEvent("db_ready", { dbPath: config.dbPath });

  // Initialize broker
  const brokerManager = new BrokerManager(config);
  try {
    await brokerManager.start();
  } catch (err) {
    logger.warn({ error: (err as Error).message }, "Primary broker failed, trying fallback");
    await brokerManager.tryFallback();
  }
  const brokerInfo = brokerManager.getInfo();
  logStructuredEvent("broker_started", {
    mode: brokerInfo.mode,
    host: brokerInfo.host,
    wsUrl: brokerInfo.wsUrl,
    connected: brokerInfo.connected,
  });

  // Create and start Express app
  const app = createApp(config, dbManager, brokerManager);

  app.listen(config.port, config.host, () => {
    logStructuredEvent("app_ready", {
      url: `http://${config.host}:${config.port}`,
      healthUrl: `http://${config.host}:${config.port}/api/health`,
      debugUrl: `http://${config.host}:${config.port}/debug.html`,
    });
    console.log(`\n✅ Server running at http://${config.host}:${config.port}`);
    console.log(`🏥 Health check: http://${config.host}:${config.port}/api/health`);
    console.log(`🔌 Broker info: http://${config.host}:${config.port}/api/broker/info`);
    console.log(`🐛 Debug page: http://${config.host}:${config.port}/debug.html\n`);
  });

  // Graceful shutdown
  process.on("SIGINT", async () => {
    logger.info("Shutting down...");
    // Stop all running devices
    try {
      const { DeviceRuntimeManager } = await import("./runtime/device-manager.js");
      // Runtime manager is in app scope, need to export it
    } catch {}
    await brokerManager.close();
    dbManager.close();
    process.exit(0);
  });
}

main().catch((err) => {
  logger.fatal({ err: err.message, stack: err.stack }, "Fatal error starting application");
  process.exit(1);
});
