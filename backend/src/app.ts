import express from "express";
import cors from "cors";
import path from "path";
import { Config } from "./config/index.js";
import { logger, logEvent } from "./logger/index.js";
import { DatabaseManager } from "./db/index.js";

export function createApp(config: Config, dbManager: DatabaseManager) {
  const app = express();

  // Middleware
  app.use(cors());
  app.use(express.json());

  // Serve debug.html from public directory
  const publicDir = path.resolve(__dirname, "../../public");
  app.use(express.static(publicDir));

  // Health check
  app.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      version: config.appVersion,
      dbStatus: "connected",
      brokerStatus: "pending",
      brokerMode: config.brokerMode,
      timestamp: new Date().toISOString(),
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
