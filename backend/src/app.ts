import express from "express";
import cors from "cors";
import path from "path";
import { Config } from "./config/index.js";
import { logger, logEvent, logStructuredEvent, logBuffer } from "./logger/index.js";
import { DatabaseManager } from "./db/index.js";
import { BrokerManager } from "./broker/index.js";
import { createTemplateRouter, createInstanceRouter } from "./api/routes.js";
import { DeviceRuntimeManager } from "./runtime/device-manager.js";
import { StateBlackboard, TickManager } from "./runtime/blackboard.js";

export function createApp(config: Config, dbManager: DatabaseManager, brokerManager: BrokerManager) {
  const app = express();

  // State blackboard and tick scheduler
  const blackboard = new StateBlackboard();
  const tickManager = new TickManager(blackboard, 1000);
  const runtimeManager = new DeviceRuntimeManager(config, blackboard);

  // Middleware
  app.use(cors());
  app.use(express.json());

  // Serve debug.html from public directory
  const publicDir = path.resolve(__dirname, "../../public");
  app.use(express.static(publicDir));

  // API routes
  app.use("/api/templates", createTemplateRouter(dbManager));
  app.use("/api/instances", createInstanceRouter(dbManager));

  // Runtime routes
  app.post("/api/runtime/devices/:deviceId/start", async (req, res) => {
    const { deviceId } = req.params;
    const instanceRepo = new (await import("./api/instances.js")).InstanceRepository(dbManager.getInstance());
    const templateRepo = new (await import("./api/templates.js")).TemplateRepository(dbManager.getInstance());

    const instance = instanceRepo.findByDeviceId(deviceId);
    if (!instance) {
      return res.status(404).json({ error: "Instance not found" });
    }
    if (!instance.enabled) {
      return res.status(400).json({ error: "Instance is disabled" });
    }

    const template = templateRepo.findById(instance.templateId);
    if (!template) {
      return res.status(400).json({ error: "Template not found" });
    }

    try {
      await runtimeManager.startDevice(template, instance);
      instanceRepo.update(instance.id!, { currentStatus: "running" });
      res.json({ message: "Device started", deviceId });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.post("/api/runtime/devices/:deviceId/stop", async (req, res) => {
    const { deviceId } = req.params;
    const instanceRepo = new (await import("./api/instances.js")).InstanceRepository(dbManager.getInstance());

    const instance = instanceRepo.findByDeviceId(deviceId);
    if (!instance) {
      return res.status(404).json({ error: "Instance not found" });
    }

    try {
      await runtimeManager.stopDevice(deviceId);
      instanceRepo.update(instance.id!, { currentStatus: "stopped" });
      res.json({ message: "Device stopped", deviceId });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.get("/api/runtime/status", (_req, res) => {
    const devices = runtimeManager.getAllRunningDevices();
    const scheduler = tickManager.getScheduler();
    const bb = tickManager.getBlackboard();
    const snapshot = bb.getLastSnapshot();

    res.json({
      runningCount: runtimeManager.getRunningCount(),
      blackboard: {
        deviceCount: bb.getDeviceCount(),
        autoModeCount: bb.getAutoModeCount(),
        version: bb.getVersion(),
        lastTickAt: bb.getLastTickAt(),
      },
      scheduler: {
        isRunning: scheduler.isRunning,
        intervalMs: scheduler.intervalMs,
        tickCount: scheduler.tickCount,
      },
      devices: devices.map(d => ({
        deviceId: d.deviceId,
        templateId: d.template.id,
        mode: d.instance.currentMode,
        status: d.instance.currentStatus,
      })),
    });
  });

  // Switch device mode
  app.put("/api/runtime/devices/:deviceId/mode", (req, res) => {
    const { deviceId } = req.params;
    const { mode } = req.body;

    if (!mode || !["manual", "auto"].includes(mode)) {
      return res.status(400).json({ error: "Mode must be 'manual' or 'auto'" });
    }

    const instanceRepo = new (require("./api/instances.js").InstanceRepository)(dbManager.getInstance());
    const instance = instanceRepo.findByDeviceId(deviceId);
    if (!instance) {
      return res.status(404).json({ error: "Instance not found" });
    }

    instanceRepo.update(instance.id!, { currentMode: mode as "manual" | "auto" });
    runtimeManager.updateDeviceMode(deviceId, mode as "manual" | "auto");

    res.json({ message: "Mode updated", deviceId, mode });
  });

  // Update strategy for running device
  app.put("/api/runtime/devices/:deviceId/strategy", (req, res) => {
    const { deviceId } = req.params;
    const { propName, config } = req.body;

    if (!propName || !config) {
      return res.status(400).json({ error: "propName and config are required" });
    }

    const updated = runtimeManager.updateStrategy(deviceId, propName, config);
    if (updated) {
      res.json({ message: "Strategy updated", deviceId, propName });
    } else {
      res.status(404).json({ error: "Device not running or property not found" });
    }
  });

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
    const brokerInfo = brokerManager.getInfo();
    const logs = logBuffer.getAll();
    res.json({
      brokerMode: brokerInfo.mode,
      brokerConnected: brokerInfo.connected,
      onlineDevices: 0,
      runningDevices: 0,
      messagesPerMinute: 0,
      heartbeatsPerMinute: 0,
      recentRuleHits: 0,
      recentCommands: 0,
      recentErrors: logs.filter(l => l.level === "error").length,
      recentLogs: logs.length,
    });
  });

  // Log reading and filtering
  app.get("/api/logs", (req, res) => {
    const { deviceId, eventType, level, limit } = req.query;
    const logs = logBuffer.filter({
      deviceId: deviceId as string | undefined,
      eventType: eventType as string | undefined,
      level: level as string | undefined,
      limit: limit ? parseInt(limit as string, 10) : 100,
    });
    res.json({
      total: logs.length,
      entries: logs,
    });
  });

  // Clear logs
  app.post("/api/logs/clear", (_req, res) => {
    logBuffer.clear();
    res.json({ message: "Logs cleared" });
  });

  // Error handler
  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    logger.error({ err: err.message, stack: err.stack }, "Unhandled error");
    res.status(500).json({ error: "Internal server error" });
  });

  // Start tick scheduler
  tickManager.start();

  return { app, tickManager, runtimeManager };
}
