import express, { Router } from "express";
import { DatabaseManager } from "../db/index.js";
import { TemplateRepository, DeviceTemplate } from "./templates.js";
import { InstanceRepository, DeviceInstance } from "./instances.js";
import { logStructuredEvent } from "../logger/index.js";

export function createTemplateRouter(dbManager: DatabaseManager): Router {
  const router = express.Router();
  const repo = new TemplateRepository(dbManager.getInstance());

  // GET /api/templates - List all templates
  router.get("/", (_req, res) => {
    const templates = repo.findAll();
    res.json({ total: templates.length, templates });
  });

  // GET /api/templates/:id - Get template by ID
  router.get("/:id", (req, res) => {
    const id = parseInt(req.params.id, 10);
    const template = repo.findById(id);
    if (!template) {
      return res.status(404).json({ error: "Template not found" });
    }
    res.json(template);
  });

  // POST /api/templates - Create template
  router.post("/", (req, res) => {
    const data = req.body as Partial<DeviceTemplate>;

    // Validation
    if (!data.name || !data.name.trim()) {
      return res.status(400).json({ error: "Template name is required" });
    }
    if (!data.deviceType || !data.deviceType.trim()) {
      return res.status(400).json({ error: "Device type is required" });
    }
    if (!data.topicBusiness || !data.topicBusiness.trim()) {
      return res.status(400).json({ error: "Business topic template is required" });
    }
    if (!data.topicControl || !data.topicControl.trim()) {
      return res.status(400).json({ error: "Control topic template is required" });
    }
    if (!data.topicHeartbeat || !data.topicHeartbeat.trim()) {
      return res.status(400).json({ error: "Heartbeat topic template is required" });
    }

    // Topic variable validation
    const topics = [data.topicBusiness, data.topicControl, data.topicHeartbeat];
    for (const topic of topics) {
      if (topic && !topic.includes("${deviceId}")) {
        return res.status(400).json({ error: `Topic must contain \${deviceId} variable: ${topic}` });
      }
    }

    const template: Omit<DeviceTemplate, "id" | "createdAt" | "updatedAt"> = {
      name: data.name.trim(),
      deviceType: data.deviceType.trim(),
      topicBusiness: data.topicBusiness.trim(),
      topicControl: data.topicControl.trim(),
      topicHeartbeat: data.topicHeartbeat.trim(),
      reportIntervalMs: data.reportIntervalMs ?? 5000,
      heartbeatIntervalMs: data.heartbeatIntervalMs ?? 30000,
      propertySchema: data.propertySchema ?? [],
      defaultStrategy: data.defaultStrategy ?? {},
      autoModeConfig: data.autoModeConfig ?? {},
    };

    const id = repo.create(template);
    logStructuredEvent("template_created", { templateId: id, name: template.name });
    res.status(201).json({ id, ...template });
  });

  // PUT /api/templates/:id - Update template
  router.put("/:id", (req, res) => {
    const id = parseInt(req.params.id, 10);
    const existing = repo.findById(id);
    if (!existing) {
      return res.status(404).json({ error: "Template not found" });
    }

    const data = req.body as Partial<DeviceTemplate>;

    // Topic variable validation if topics are being updated
    const topics = [data.topicBusiness, data.topicControl, data.topicHeartbeat].filter(Boolean) as string[];
    for (const topic of topics) {
      if (!topic.includes("${deviceId}")) {
        return res.status(400).json({ error: `Topic must contain \${deviceId} variable: ${topic}` });
      }
    }

    const updated = repo.update(id, data);
    if (updated) {
      logStructuredEvent("template_updated", { templateId: id, name: data.name ?? existing.name });
      const updatedTemplate = repo.findById(id);
      res.json(updatedTemplate);
    } else {
      res.status(400).json({ error: "No fields to update" });
    }
  });

  // DELETE /api/templates/:id - Delete template
  router.delete("/:id", (req, res) => {
    const id = parseInt(req.params.id, 10);
    const existing = repo.findById(id);
    if (!existing) {
      return res.status(404).json({ error: "Template not found" });
    }

    const deleted = repo.delete(id);
    if (deleted) {
      logStructuredEvent("template_deleted", { templateId: id, name: existing.name });
      res.json({ message: "Template deleted" });
    } else {
      res.status(500).json({ error: "Failed to delete template" });
    }
  });

  return router;
}

export function createInstanceRouter(dbManager: DatabaseManager): Router {
  const router = express.Router();
  const repo = new InstanceRepository(dbManager.getInstance());
  const templateRepo = new TemplateRepository(dbManager.getInstance());

  // GET /api/instances - List all instances
  router.get("/", (req, res) => {
    const filter = {
      templateId: req.query.templateId ? parseInt(req.query.templateId as string, 10) : undefined,
      enabled: req.query.enabled !== undefined ? req.query.enabled === "true" : undefined,
      currentMode: req.query.currentMode as string | undefined,
      currentStatus: req.query.currentStatus as string | undefined,
    };
    const instances = repo.findAll(filter);
    res.json({ total: instances.length, instances });
  });

  // GET /api/instances/:id - Get instance by ID
  router.get("/:id", (req, res) => {
    const id = parseInt(req.params.id, 10);
    const instance = repo.findById(id);
    if (!instance) {
      return res.status(404).json({ error: "Instance not found" });
    }

    // Interpolate topics
    const template = templateRepo.findById(instance.templateId);
    const response: any = { ...instance };
    if (template) {
      response.businessTopic = template.topicBusiness.replace(/\$\{deviceId\}/g, instance.deviceId);
      response.controlTopic = template.topicControl.replace(/\$\{deviceId\}/g, instance.deviceId);
      response.heartbeatTopic = template.topicHeartbeat.replace(/\$\{deviceId\}/g, instance.deviceId);
    }
    res.json(response);
  });

  // POST /api/instances - Create single instance
  router.post("/", (req, res) => {
    const data = req.body as Partial<DeviceInstance>;

    if (!data.deviceId || !data.deviceId.trim()) {
      return res.status(400).json({ error: "Device ID is required" });
    }
    if (!data.templateId) {
      return res.status(400).json({ error: "Template ID is required" });
    }

    // Check template exists
    const template = templateRepo.findById(data.templateId);
    if (!template) {
      return res.status(400).json({ error: "Template not found" });
    }

    // Check device ID unique
    if (repo.findByDeviceId(data.deviceId)) {
      return res.status(400).json({ error: "Device ID already exists" });
    }

    // Interpolate topics for display
    const deviceId = data.deviceId.trim();
    const businessTopic = template.topicBusiness.replace(/\$\{deviceId\}/g, deviceId);
    const controlTopic = template.topicControl.replace(/\$\{deviceId\}/g, deviceId);
    const heartbeatTopic = template.topicHeartbeat.replace(/\$\{deviceId\}/g, deviceId);

    const instance: Omit<DeviceInstance, "id" | "createdAt" | "updatedAt"> = {
      deviceId,
      templateId: data.templateId,
      enabled: data.enabled ?? true,
      currentMode: data.currentMode ?? "manual",
      currentStatus: "stopped",
      onlineStatus: "offline",
      reportIntervalMs: data.reportIntervalMs ?? template.reportIntervalMs,
      heartbeatIntervalMs: data.heartbeatIntervalMs ?? template.heartbeatIntervalMs,
      runtimeParams: data.runtimeParams ?? {},
    };

    const id = repo.create(instance);
    logStructuredEvent("instance_created", {
      deviceId: instance.deviceId,
      templateId: instance.templateId,
      businessTopic,
      controlTopic,
      heartbeatTopic,
    });

    res.status(201).json({
      id,
      ...instance,
      businessTopic,
      controlTopic,
      heartbeatTopic,
    });
  });

  // POST /api/instances/batch - Batch create instances
  router.post("/batch", (req, res) => {
    const { templateId, prefix, count, startIndex = 1, padding = 3 } = req.body;

    if (!templateId) {
      return res.status(400).json({ error: "Template ID is required" });
    }
    if (!prefix || !prefix.trim()) {
      return res.status(400).json({ error: "Prefix is required" });
    }
    if (!count || count < 1 || count > 1000) {
      return res.status(400).json({ error: "Count must be between 1 and 1000" });
    }

    const template = templateRepo.findById(templateId);
    if (!template) {
      return res.status(400).json({ error: "Template not found" });
    }

    const instances: Array<Omit<DeviceInstance, "id" | "createdAt" | "updatedAt">> = [];
    const created: Array<DeviceInstance & { businessTopic: string; controlTopic: string; heartbeatTopic: string }> = [];

    for (let i = 0; i < count; i++) {
      const num = startIndex + i;
      const deviceId = prefix + String(num).padStart(padding, "0");

      // Check uniqueness
      if (repo.findByDeviceId(deviceId)) {
        continue; // Skip existing
      }

      const businessTopic = template.topicBusiness.replace(/\$\{deviceId\}/g, deviceId);
      const controlTopic = template.topicControl.replace(/\$\{deviceId\}/g, deviceId);
      const heartbeatTopic = template.topicHeartbeat.replace(/\$\{deviceId\}/g, deviceId);

      instances.push({
        deviceId,
        templateId,
        enabled: true,
        currentMode: "manual",
        currentStatus: "stopped",
        onlineStatus: "offline",
        reportIntervalMs: template.reportIntervalMs,
        heartbeatIntervalMs: template.heartbeatIntervalMs,
        runtimeParams: {},
      });

      created.push({
        deviceId,
        templateId,
        enabled: true,
        currentMode: "manual",
        currentStatus: "stopped",
        onlineStatus: "offline",
        reportIntervalMs: template.reportIntervalMs,
        heartbeatIntervalMs: template.heartbeatIntervalMs,
        runtimeParams: {},
        businessTopic,
        controlTopic,
        heartbeatTopic,
      });
    }

    if (instances.length === 0) {
      return res.status(400).json({ error: "All device IDs already exist" });
    }

    const ids = repo.createBatch(instances);
    logStructuredEvent("instances_batch_created", {
      templateId,
      prefix,
      count: instances.length,
      deviceIds: instances.map(i => i.deviceId),
    });

    res.status(201).json({
      created: ids.length,
      skipped: count - ids.length,
      instances: ids.map((id, idx) => ({ id, ...created[idx] })),
    });
  });

  // PUT /api/instances/:id - Update instance
  router.put("/:id", (req, res) => {
    const id = parseInt(req.params.id, 10);
    const existing = repo.findById(id);
    if (!existing) {
      return res.status(404).json({ error: "Instance not found" });
    }

    const data = req.body as Partial<DeviceInstance>;
    const updated = repo.update(id, data);

    if (updated) {
      logStructuredEvent("instance_updated", {
        deviceId: existing.deviceId,
        changes: Object.keys(data),
      });
      res.json(repo.findById(id));
    } else {
      res.status(400).json({ error: "No fields to update" });
    }
  });

  // DELETE /api/instances/:id - Delete instance
  router.delete("/:id", (req, res) => {
    const id = parseInt(req.params.id, 10);
    const existing = repo.findById(id);
    if (!existing) {
      return res.status(404).json({ error: "Instance not found" });
    }

    const deleted = repo.delete(id);
    if (deleted) {
      logStructuredEvent("instance_deleted", { deviceId: existing.deviceId });
      res.json({ message: "Instance deleted" });
    } else {
      res.status(500).json({ error: "Failed to delete instance" });
    }
  });

  return router;
}
