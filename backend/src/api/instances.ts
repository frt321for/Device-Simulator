import Database from "better-sqlite3";

export interface DeviceInstance {
  id?: number;
  deviceId: string;
  templateId: number;
  enabled: boolean;
  currentMode: "manual" | "auto";
  currentStatus: "stopped" | "running";
  onlineStatus: "offline" | "online";
  reportIntervalMs?: number;
  heartbeatIntervalMs?: number;
  runtimeParams: Record<string, unknown>;
  lastReportAt?: string;
  lastHeartbeatAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export class InstanceRepository {
  private db: Database.Database;

  constructor(db: Database.Database) {
    this.db = db;
  }

  create(instance: Omit<DeviceInstance, "id" | "createdAt" | "updatedAt">): number {
    const stmt = this.db.prepare(`
      INSERT INTO device_instances (
        device_id, template_id, enabled, current_mode, current_status, online_status,
        report_interval_ms, heartbeat_interval_ms, runtime_params_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const result = stmt.run(
      instance.deviceId,
      instance.templateId,
      instance.enabled ? 1 : 0,
      instance.currentMode,
      instance.currentStatus,
      instance.onlineStatus,
      instance.reportIntervalMs ?? null,
      instance.heartbeatIntervalMs ?? null,
      JSON.stringify(instance.runtimeParams)
    );
    return result.lastInsertRowid as number;
  }

  createBatch(instances: Array<Omit<DeviceInstance, "id" | "createdAt" | "updatedAt">>): number[] {
    const ids: number[] = [];
    const insert = this.db.prepare(`
      INSERT INTO device_instances (
        device_id, template_id, enabled, current_mode, current_status, online_status,
        report_interval_ms, heartbeat_interval_ms, runtime_params_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const transaction = this.db.transaction((items: typeof instances) => {
      for (const item of items) {
        const result = insert.run(
          item.deviceId,
          item.templateId,
          item.enabled ? 1 : 0,
          item.currentMode,
          item.currentStatus,
          item.onlineStatus,
          item.reportIntervalMs ?? null,
          item.heartbeatIntervalMs ?? null,
          JSON.stringify(item.runtimeParams)
        );
        ids.push(result.lastInsertRowid as number);
      }
    });

    transaction(instances);
    return ids;
  }

  findById(id: number): DeviceInstance | undefined {
    const row = this.db.prepare("SELECT * FROM device_instances WHERE id = ?").get(id) as any;
    if (!row) return undefined;
    return this.rowToInstance(row);
  }

  findByDeviceId(deviceId: string): DeviceInstance | undefined {
    const row = this.db.prepare("SELECT * FROM device_instances WHERE device_id = ?").get(deviceId) as any;
    if (!row) return undefined;
    return this.rowToInstance(row);
  }

  findAll(filter?: { templateId?: number; enabled?: boolean; currentMode?: string; currentStatus?: string }): DeviceInstance[] {
    let sql = "SELECT * FROM device_instances";
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filter?.templateId !== undefined) {
      conditions.push("template_id = ?");
      params.push(filter.templateId);
    }
    if (filter?.enabled !== undefined) {
      conditions.push("enabled = ?");
      params.push(filter.enabled ? 1 : 0);
    }
    if (filter?.currentMode) {
      conditions.push("current_mode = ?");
      params.push(filter.currentMode);
    }
    if (filter?.currentStatus) {
      conditions.push("current_status = ?");
      params.push(filter.currentStatus);
    }

    if (conditions.length > 0) {
      sql += " WHERE " + conditions.join(" AND ");
    }
    sql += " ORDER BY id DESC";

    const rows = this.db.prepare(sql).all(...params) as any[];
    return rows.map(r => this.rowToInstance(r));
  }

  update(id: number, instance: Partial<DeviceInstance>): boolean {
    const fields: string[] = [];
    const values: unknown[] = [];

    if (instance.enabled !== undefined) { fields.push("enabled = ?"); values.push(instance.enabled ? 1 : 0); }
    if (instance.currentMode !== undefined) { fields.push("current_mode = ?"); values.push(instance.currentMode); }
    if (instance.currentStatus !== undefined) { fields.push("current_status = ?"); values.push(instance.currentStatus); }
    if (instance.onlineStatus !== undefined) { fields.push("online_status = ?"); values.push(instance.onlineStatus); }
    if (instance.reportIntervalMs !== undefined) { fields.push("report_interval_ms = ?"); values.push(instance.reportIntervalMs); }
    if (instance.heartbeatIntervalMs !== undefined) { fields.push("heartbeat_interval_ms = ?"); values.push(instance.heartbeatIntervalMs); }
    if (instance.runtimeParams !== undefined) { fields.push("runtime_params_json = ?"); values.push(JSON.stringify(instance.runtimeParams)); }
    if (instance.lastReportAt !== undefined) { fields.push("last_report_at = ?"); values.push(instance.lastReportAt); }
    if (instance.lastHeartbeatAt !== undefined) { fields.push("last_heartbeat_at = ?"); values.push(instance.lastHeartbeatAt); }

    if (fields.length === 0) return false;

    fields.push("updated_at = datetime('now')");
    values.push(id);

    const stmt = this.db.prepare(`UPDATE device_instances SET ${fields.join(", ")} WHERE id = ?`);
    const result = stmt.run(...values);
    return (result.changes as number) > 0;
  }

  delete(id: number): boolean {
    const result = this.db.prepare("DELETE FROM device_instances WHERE id = ?").run(id);
    return (result.changes as number) > 0;
  }

  private rowToInstance(row: any): DeviceInstance {
    return {
      id: row.id,
      deviceId: row.device_id,
      templateId: row.template_id,
      enabled: row.enabled === 1,
      currentMode: row.current_mode,
      currentStatus: row.current_status,
      onlineStatus: row.online_status,
      reportIntervalMs: row.report_interval_ms,
      heartbeatIntervalMs: row.heartbeat_interval_ms,
      runtimeParams: JSON.parse(row.runtime_params_json || "{}"),
      lastReportAt: row.last_report_at,
      lastHeartbeatAt: row.last_heartbeat_at,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
}
