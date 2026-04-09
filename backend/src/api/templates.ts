import Database from "better-sqlite3";

export interface DeviceProperty {
  name: string;
  type: "number" | "boolean" | "string";
  defaultValue: number | boolean | string;
  allowCommandOverride: boolean;
}

export interface DeviceTemplate {
  id?: number;
  name: string;
  deviceType: string;
  topicBusiness: string;
  topicControl: string;
  topicHeartbeat: string;
  reportIntervalMs: number;
  heartbeatIntervalMs: number;
  propertySchema: DeviceProperty[];
  defaultStrategy: Record<string, unknown>;
  autoModeConfig: Record<string, unknown>;
  createdAt?: string;
  updatedAt?: string;
}

export class TemplateRepository {
  private db: Database.Database;

  constructor(db: Database.Database) {
    this.db = db;
  }

  create(template: Omit<DeviceTemplate, "id" | "createdAt" | "updatedAt">): number {
    const stmt = this.db.prepare(`
      INSERT INTO device_templates (
        name, device_type, topic_business, topic_control, topic_heartbeat,
        report_interval_ms, heartbeat_interval_ms,
        property_schema_json, default_strategy_json, auto_mode_config_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const result = stmt.run(
      template.name,
      template.deviceType,
      template.topicBusiness,
      template.topicControl,
      template.topicHeartbeat,
      template.reportIntervalMs,
      template.heartbeatIntervalMs,
      JSON.stringify(template.propertySchema),
      JSON.stringify(template.defaultStrategy),
      JSON.stringify(template.autoModeConfig)
    );
    return result.lastInsertRowid as number;
  }

  findById(id: number): DeviceTemplate | undefined {
    const row = this.db.prepare("SELECT * FROM device_templates WHERE id = ?").get(id) as any;
    if (!row) return undefined;
    return this.rowToTemplate(row);
  }

  findAll(): DeviceTemplate[] {
    const rows = this.db.prepare("SELECT * FROM device_templates ORDER BY id DESC").all() as any[];
    return rows.map(r => this.rowToTemplate(r));
  }

  update(id: number, template: Partial<DeviceTemplate>): boolean {
    const fields: string[] = [];
    const values: unknown[] = [];

    if (template.name !== undefined) { fields.push("name = ?"); values.push(template.name); }
    if (template.deviceType !== undefined) { fields.push("device_type = ?"); values.push(template.deviceType); }
    if (template.topicBusiness !== undefined) { fields.push("topic_business = ?"); values.push(template.topicBusiness); }
    if (template.topicControl !== undefined) { fields.push("topic_control = ?"); values.push(template.topicControl); }
    if (template.topicHeartbeat !== undefined) { fields.push("topic_heartbeat = ?"); values.push(template.topicHeartbeat); }
    if (template.reportIntervalMs !== undefined) { fields.push("report_interval_ms = ?"); values.push(template.reportIntervalMs); }
    if (template.heartbeatIntervalMs !== undefined) { fields.push("heartbeat_interval_ms = ?"); values.push(template.heartbeatIntervalMs); }
    if (template.propertySchema !== undefined) { fields.push("property_schema_json = ?"); values.push(JSON.stringify(template.propertySchema)); }
    if (template.defaultStrategy !== undefined) { fields.push("default_strategy_json = ?"); values.push(JSON.stringify(template.defaultStrategy)); }
    if (template.autoModeConfig !== undefined) { fields.push("auto_mode_config_json = ?"); values.push(JSON.stringify(template.autoModeConfig)); }

    if (fields.length === 0) return false;

    fields.push("updated_at = datetime('now')");
    values.push(id);

    const stmt = this.db.prepare(`UPDATE device_templates SET ${fields.join(", ")} WHERE id = ?`);
    const result = stmt.run(...values);
    return (result.changes as number) > 0;
  }

  delete(id: number): boolean {
    const result = this.db.prepare("DELETE FROM device_templates WHERE id = ?").run(id);
    return (result.changes as number) > 0;
  }

  private rowToTemplate(row: any): DeviceTemplate {
    return {
      id: row.id,
      name: row.name,
      deviceType: row.device_type,
      topicBusiness: row.topic_business,
      topicControl: row.topic_control,
      topicHeartbeat: row.topic_heartbeat,
      reportIntervalMs: row.report_interval_ms,
      heartbeatIntervalMs: row.heartbeat_interval_ms,
      propertySchema: JSON.parse(row.property_schema_json || "[]"),
      defaultStrategy: JSON.parse(row.default_strategy_json || "{}"),
      autoModeConfig: JSON.parse(row.auto_mode_config_json || "{}"),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
}
