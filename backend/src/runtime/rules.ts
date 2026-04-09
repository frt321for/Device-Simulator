import Database from "better-sqlite3";

export interface RuleCondition {
  field: string;
  operator: "gte" | "lte" | "eq" | "neq" | "gt" | "lt";
  value: number | boolean | string;
}

export interface RuleAction {
  command: Record<string, unknown>;
}

export interface RuleDefinition {
  id?: number;
  name: string;
  ruleType: "control" | "physical";
  sourceDeviceId: string;
  targetDeviceId: string;
  condition: RuleCondition;
  action: RuleAction;
  cooldownMs: number;
  enabled: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export class RuleRepository {
  private db: Database.Database;

  constructor(db: Database.Database) {
    this.db = db;
  }

  create(rule: Omit<RuleDefinition, "id" | "createdAt" | "updatedAt">): number {
    const stmt = this.db.prepare(`
      INSERT INTO rule_definitions (
        name, rule_type, source_device_id, target_device_id,
        condition_json, action_json, cooldown_ms, enabled
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const result = stmt.run(
      rule.name,
      rule.ruleType,
      rule.sourceDeviceId,
      rule.targetDeviceId,
      JSON.stringify(rule.condition),
      JSON.stringify(rule.action),
      rule.cooldownMs,
      rule.enabled ? 1 : 0
    );
    return result.lastInsertRowid as number;
  }

  findById(id: number): RuleDefinition | undefined {
    const row = this.db.prepare("SELECT * FROM rule_definitions WHERE id = ?").get(id) as any;
    if (!row) return undefined;
    return this.rowToRule(row);
  }

  findAll(filter?: { ruleType?: string; enabled?: boolean; sourceDeviceId?: string }): RuleDefinition[] {
    let sql = "SELECT * FROM rule_definitions";
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filter?.ruleType) {
      conditions.push("rule_type = ?");
      params.push(filter.ruleType);
    }
    if (filter?.enabled !== undefined) {
      conditions.push("enabled = ?");
      params.push(filter.enabled ? 1 : 0);
    }
    if (filter?.sourceDeviceId) {
      conditions.push("source_device_id = ?");
      params.push(filter.sourceDeviceId);
    }

    if (conditions.length > 0) {
      sql += " WHERE " + conditions.join(" AND ");
    }
    sql += " ORDER BY id DESC";

    const rows = this.db.prepare(sql).all(...params) as any[];
    return rows.map(r => this.rowToRule(r));
  }

  findActiveControlRules(sourceDeviceId: string): RuleDefinition[] {
    return this.findAll({ ruleType: "control", enabled: true, sourceDeviceId });
  }

  update(id: number, rule: Partial<RuleDefinition>): boolean {
    const fields: string[] = [];
    const values: unknown[] = [];

    if (rule.name !== undefined) { fields.push("name = ?"); values.push(rule.name); }
    if (rule.ruleType !== undefined) { fields.push("rule_type = ?"); values.push(rule.ruleType); }
    if (rule.sourceDeviceId !== undefined) { fields.push("source_device_id = ?"); values.push(rule.sourceDeviceId); }
    if (rule.targetDeviceId !== undefined) { fields.push("target_device_id = ?"); values.push(rule.targetDeviceId); }
    if (rule.condition !== undefined) { fields.push("condition_json = ?"); values.push(JSON.stringify(rule.condition)); }
    if (rule.action !== undefined) { fields.push("action_json = ?"); values.push(JSON.stringify(rule.action)); }
    if (rule.cooldownMs !== undefined) { fields.push("cooldown_ms = ?"); values.push(rule.cooldownMs); }
    if (rule.enabled !== undefined) { fields.push("enabled = ?"); values.push(rule.enabled ? 1 : 0); }

    if (fields.length === 0) return false;

    fields.push("updated_at = datetime('now')");
    values.push(id);

    const stmt = this.db.prepare(`UPDATE rule_definitions SET ${fields.join(", ")} WHERE id = ?`);
    const result = stmt.run(...values);
    return (result.changes as number) > 0;
  }

  delete(id: number): boolean {
    const result = this.db.prepare("DELETE FROM rule_definitions WHERE id = ?").run(id);
    return (result.changes as number) > 0;
  }

  private rowToRule(row: any): RuleDefinition {
    return {
      id: row.id,
      name: row.name,
      ruleType: row.rule_type,
      sourceDeviceId: row.source_device_id,
      targetDeviceId: row.target_device_id,
      condition: JSON.parse(row.condition_json || "{}"),
      action: JSON.parse(row.action_json || "{}"),
      cooldownMs: row.cooldown_ms,
      enabled: row.enabled === 1,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
}
