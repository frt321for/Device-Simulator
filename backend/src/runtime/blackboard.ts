import { logger } from "../logger/index.js";

export interface DeviceState {
  deviceId: string;
  templateId: number;
  mode: "manual" | "auto";
  status: "stopped" | "running";
  online: boolean;
  properties: Record<string, unknown>;
  lastUpdateAt: number;
}

export interface BlackboardSnapshot {
  version: number;
  tickAt: string;
  devices: Map<string, DeviceState>;
}

export class StateBlackboard {
  private devices: Map<string, DeviceState> = new Map();
  private version: number = 0;
  private lastSnapshot?: BlackboardSnapshot;
  private lastTickAt?: string;

  updateDevice(state: DeviceState): void {
    this.devices.set(state.deviceId, state);
  }

  removeDevice(deviceId: string): boolean {
    return this.devices.delete(deviceId);
  }

  getDevice(deviceId: string): DeviceState | undefined {
    return this.devices.get(deviceId);
  }

  getAutoModeDevices(): DeviceState[] {
    return Array.from(this.devices.values()).filter(d => d.mode === "auto" && d.status === "running");
  }

  getDeviceCount(): number {
    return this.devices.size;
  }

  getAutoModeCount(): number {
    return this.getAutoModeDevices().length;
  }

  createSnapshot(): BlackboardSnapshot {
    this.version++;
    this.lastTickAt = new Date().toISOString();

    // Deep copy for read-only snapshot
    const snapshot: BlackboardSnapshot = {
      version: this.version,
      tickAt: this.lastTickAt,
      devices: new Map(),
    };

    for (const [id, state] of this.devices) {
      snapshot.devices.set(id, {
        ...state,
        properties: { ...state.properties },
      });
    }

    this.lastSnapshot = snapshot;
    return snapshot;
  }

  getLastSnapshot(): BlackboardSnapshot | undefined {
    return this.lastSnapshot;
  }

  getVersion(): number {
    return this.version;
  }

  getLastTickAt(): string | undefined {
    return this.lastTickAt;
  }

  clear(): void {
    this.devices.clear();
    this.version = 0;
    this.lastSnapshot = undefined;
  }
}

export interface TickScheduler {
  intervalMs: number;
  isRunning: boolean;
  tickCount: number;
}

export class TickManager {
  private blackboard: StateBlackboard;
  private scheduler: TickScheduler;
  private timer?: NodeJS.Timeout;
  private onTick?: (snapshot: BlackboardSnapshot) => void;

  constructor(blackboard: StateBlackboard, intervalMs: number = 1000) {
    this.blackboard = blackboard;
    this.scheduler = {
      intervalMs,
      isRunning: false,
      tickCount: 0,
    };
  }

  setOnTick(callback: (snapshot: BlackboardSnapshot) => void): void {
    this.onTick = callback;
  }

  start(): void {
    if (this.scheduler.isRunning) return;

    this.scheduler.isRunning = true;
    this.scheduler.tickCount = 0;

    this.timer = setInterval(() => {
      this.tick();
    }, this.scheduler.intervalMs);

    logger.info({ intervalMs: this.scheduler.intervalMs }, "Tick scheduler started");
  }

  stop(): void {
    if (!this.scheduler.isRunning) return;

    if (this.timer) {
      clearInterval(this.timer);
      this.timer = undefined;
    }

    this.scheduler.isRunning = false;
    logger.info("Tick scheduler stopped");
  }

  private tick(): void {
    this.scheduler.tickCount++;
    const snapshot = this.blackboard.createSnapshot();

    logger.debug({
      tick: this.scheduler.tickCount,
      version: snapshot.version,
      deviceCount: snapshot.devices.size,
    }, "Tick completed");

    if (this.onTick) {
      try {
        this.onTick(snapshot);
      } catch (err) {
        logger.error({ tick: this.scheduler.tickCount, error: (err as Error).message }, "Tick callback error");
      }
    }
  }

  getScheduler(): TickScheduler {
    return { ...this.scheduler };
  }

  getBlackboard(): StateBlackboard {
    return this.blackboard;
  }
}
