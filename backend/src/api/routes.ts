import express from "express";
import { DatabaseManager } from "../db/index.js";
import { TemplateRepository, DeviceTemplate } from "./templates.js";
import { logStructuredEvent } from "../logger/index.js";

export function createTemplateRouter(dbManager: DatabaseManager) {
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
