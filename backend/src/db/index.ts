import Database from "better-sqlite3";
import path from "path";
import fs from "fs";
import { logger } from "../logger";
import { Config } from "../config";

export class DatabaseManager {
  private db: Database.Database;

  constructor(config: Config) {
    const dir = path.dirname(config.dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    this.db = new Database(config.dbPath);
    this.db.pragma("journal_mode = WAL");
    this.db.pragma("foreign_keys = ON");
  }

  getInstance(): Database.Database {
    return this.db;
  }

  close(): void {
    this.db.close();
  }
}

export function createDatabase(config: Config): DatabaseManager {
  const dbManager = new DatabaseManager(config);
  const db = dbManager.getInstance();

  // Create migration version table
  db.exec(`
    CREATE TABLE IF NOT EXISTS migration_version (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      version INTEGER NOT NULL DEFAULT 0,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // Initialize version if empty
  const versionRow = db.prepare("SELECT version FROM migration_version WHERE id = 1").get() as { version: number } | undefined;
  if (!versionRow) {
    db.prepare("INSERT INTO migration_version (id, version) VALUES (1, 0)").run();
  }

  const currentVersion = versionRow?.version ?? 0;

  // Run migrations
  runMigrations(db, currentVersion);

  return dbManager;
}

function runMigrations(db: Database.Database, currentVersion: number) {
  const migrations = [
    { version: 1, name: "create_core_tables", sql: MIGRATION_001 },
  ];

  for (const migration of migrations) {
    if (migration.version > currentVersion) {
      logger.info({ migration: migration.name, version: migration.version }, "Running migration");
      db.transaction(() => {
        db.exec(migration.sql);
        db.prepare("UPDATE migration_version SET version = ?, applied_at = datetime('now') WHERE id = 1").run(migration.version);
      })();
      logger.info({ migration: migration.name }, "Migration completed");
    }
  }
}

const MIGRATION_001 = `
-- App settings (key-value pairs)
CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Broker settings (single row, key-value style for flexibility)
CREATE TABLE IF NOT EXISTS broker_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  mode TEXT NOT NULL DEFAULT 'external' CHECK (mode IN ('external', 'internal')),
  host TEXT NOT NULL DEFAULT '127.0.0.1',
  tcp_port INTEGER NOT NULL DEFAULT 1883,
  ws_port INTEGER NOT NULL DEFAULT 8083,
  ws_url TEXT NOT NULL DEFAULT 'ws://127.0.0.1:8083/mqtt',
  username TEXT DEFAULT '',
  password TEXT DEFAULT '',
  internal_tcp_port INTEGER DEFAULT 1884,
  internal_ws_port INTEGER DEFAULT 8084,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Device templates
CREATE TABLE IF NOT EXISTS device_templates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  device_type TEXT NOT NULL,
  topic_business TEXT NOT NULL,
  topic_control TEXT NOT NULL,
  topic_heartbeat TEXT NOT NULL,
  report_interval_ms INTEGER NOT NULL DEFAULT 5000,
  heartbeat_interval_ms INTEGER NOT NULL DEFAULT 30000,
  property_schema_json TEXT NOT NULL DEFAULT '[]',
  default_strategy_json TEXT NOT NULL DEFAULT '{}',
  auto_mode_config_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Device instances
CREATE TABLE IF NOT EXISTS device_instances (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  device_id TEXT NOT NULL UNIQUE,
  template_id INTEGER NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1,
  current_mode TEXT NOT NULL DEFAULT 'manual' CHECK (current_mode IN ('manual', 'auto')),
  current_status TEXT NOT NULL DEFAULT 'stopped' CHECK (current_status IN ('stopped', 'running')),
  online_status TEXT NOT NULL DEFAULT 'offline' CHECK (online_status IN ('offline', 'online')),
  report_interval_ms INTEGER,
  heartbeat_interval_ms INTEGER,
  runtime_params_json TEXT NOT NULL DEFAULT '{}',
  last_report_at TEXT,
  last_heartbeat_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (template_id) REFERENCES device_templates(id) ON DELETE CASCADE
);

-- Rule definitions
CREATE TABLE IF NOT EXISTS rule_definitions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  rule_type TEXT NOT NULL CHECK (rule_type IN ('control', 'physical')),
  source_device_id TEXT NOT NULL,
  target_device_id TEXT NOT NULL,
  condition_json TEXT NOT NULL DEFAULT '{}',
  action_json TEXT NOT NULL DEFAULT '{}',
  cooldown_ms INTEGER NOT NULL DEFAULT 5000,
  enabled INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Optional runtime logs (ring buffer style, limited rows)
CREATE TABLE IF NOT EXISTS runtime_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_type TEXT NOT NULL,
  level TEXT NOT NULL DEFAULT 'info',
  device_id TEXT,
  template_id INTEGER,
  rule_id INTEGER,
  topic TEXT,
  tick_id TEXT,
  command_id TEXT,
  message TEXT,
  data_json TEXT DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Indexes for filtering
CREATE INDEX IF NOT EXISTS idx_device_instances_template_id ON device_instances(template_id);
CREATE INDEX IF NOT EXISTS idx_device_instances_device_id ON device_instances(device_id);
CREATE INDEX IF NOT EXISTS idx_device_instances_enabled ON device_instances(enabled);
CREATE INDEX IF NOT EXISTS idx_device_instances_status ON device_instances(current_status);
CREATE INDEX IF NOT EXISTS idx_device_instances_mode ON device_instances(current_mode);
CREATE INDEX IF NOT EXISTS idx_rule_definitions_source ON rule_definitions(source_device_id);
CREATE INDEX IF NOT EXISTS idx_rule_definitions_enabled ON rule_definitions(enabled);
CREATE INDEX IF NOT EXISTS idx_runtime_logs_event_type ON runtime_logs(event_type);
CREATE INDEX IF NOT EXISTS idx_runtime_logs_device_id ON runtime_logs(device_id);
CREATE INDEX IF NOT EXISTS idx_runtime_logs_created_at ON runtime_logs(created_at);
`;
