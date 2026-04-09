import { logger } from "./index.js";

export interface LogEntry {
  id: number;
  timestamp: string;
  level: string;
  eventType: string;
  deviceId?: string;
  templateId?: number;
  ruleId?: number;
  topic?: string;
  tickId?: string;
  commandId?: string;
  message: string;
  dataJson?: string;
}

export class LogBuffer {
  private entries: LogEntry[] = [];
  private maxSize: number;
  private nextId: number = 1;

  constructor(maxSize: number = 500) {
    this.maxSize = maxSize;
  }

  push(entry: Omit<LogEntry, "id">): void {
    this.entries.push({ ...entry, id: this.nextId++ });
    if (this.entries.length > this.maxSize) {
      this.entries = this.entries.slice(this.entries.length - this.maxSize);
    }
  }

  getAll(limit: number = 100): LogEntry[] {
    return this.entries.slice(-limit).reverse();
  }

  filter(options: {
    deviceId?: string;
    eventType?: string;
    level?: string;
    limit?: number;
  }): LogEntry[] {
    let filtered = this.entries;
    if (options.deviceId) {
      filtered = filtered.filter(e => e.deviceId === options.deviceId);
    }
    if (options.eventType) {
      filtered = filtered.filter(e => e.eventType === options.eventType);
    }
    if (options.level) {
      filtered = filtered.filter(e => e.level === options.level);
    }
    return filtered.slice(- (options.limit || 100)).reverse();
  }

  clear(): void {
    this.entries = [];
  }
}

export const logBuffer = new LogBuffer(500);

export function logStructuredEvent(
  eventType: string,
  data: Record<string, unknown> = {},
  level: "info" | "warn" | "error" | "debug" = "info"
) {
  const entry: Omit<LogEntry, "id"> = {
    timestamp: new Date().toISOString(),
    level,
    eventType,
    deviceId: data.deviceId as string | undefined,
    templateId: data.templateId as number | undefined,
    ruleId: data.ruleId as number | undefined,
    topic: data.topic as string | undefined,
    tickId: data.tickId as string | undefined,
    commandId: data.commandId as string | undefined,
    message: (data.message as string) || eventType,
    dataJson: JSON.stringify(data),
  };

  logBuffer.push(entry);
  logger[level](entry);
}
