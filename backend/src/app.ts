import express from "express";
import cors from "cors";
import path from "path";
import { Config } from "./config/index.js";
import { logger, logEvent } from "./logger/index.js";
import { DatabaseManager } from "./db/index.js";
import { BrokerManager } from "./broker/index.js";

export function createApp(config: Config, dbManager: DatabaseManager, brokerManager: BrokerManager) {
  const app = express();

  // Middleware
  app.use(cors());
  app.use(express.json());

  // Serve debug.html from public directory
  const publicDir = path.resolve(__dirname, "../../public");
  app.use(express.static(publicDir));

  // Health check
  app.get("/api/health", async (_req, res) => {
    const brokerInfo = brokerManager.getInfo();
    const testResult = await brokerManager.testConnection();
    res.json({
      status: "ok",
      version: config.appVersion,
      dbStatus: "connected",
      brokerStatus: brokerInfo.connected ? "connected" : testResult.success ? "connected" : "disconnected",
      brokerMode: brokerInfo.mode,
      timestamp: new Date().toISOString(),
    });
  });

  // Broker info and test endpoint
  app.get("/api/broker/info", async (_req, res) => {
    const info = brokerManager.getInfo();
    const test = await brokerManager.testConnection();
    res.json({
      ...info,
      connectionTest: test,
    });
  });

  // Runtime summary (placeholder for stage 1)
  app.get("/api/runtime/summary", (_req, res) => {
    res.json({
      brokerMode: config.brokerMode,
      onlineDevices: 0,
      runningDevices: 0,
      messagesPerMinute: 0,
      heartbeatsPerMinute: 0,
      recentRuleHits: 0,
      recentCommands: 0,
      recentErrors: 0,
    });
  });

  // Error handler
  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    logger.error({ err: err.message, stack: err.stack }, "Unhandled error");
    res.status(500).json({ error: "Internal server error" });
  });

  return app;
}
