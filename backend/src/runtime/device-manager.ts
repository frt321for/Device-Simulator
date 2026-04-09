import mqtt from "mqtt";
import { Config } from "../config/index.js";
import { DeviceTemplate } from "./templates.js";
import { DeviceInstance } from "./instances.js";
import { logStructuredEvent, logger } from "../logger/index.js";

export interface DeviceRuntime {
  deviceId: string;
  template: DeviceTemplate;
  instance: DeviceInstance;
  mqttClient: mqtt.MqttClient;
  reportTimer?: NodeJS.Timeout;
  heartbeatTimer?: NodeJS.Timeout;
  isRunning: boolean;
  lastTickValue: Record<string, number>;
}

export class DeviceRuntimeManager {
  private config: Config;
  private devices: Map<string, DeviceRuntime> = new Map();

  constructor(config: Config) {
    this.config = config;
  }

  async startDevice(template: DeviceTemplate, instance: DeviceInstance): Promise<DeviceRuntime> {
    const deviceId = instance.deviceId;

    // Check if already running
    if (this.devices.has(deviceId)) {
      throw new Error(`Device ${deviceId} is already running`);
    }

    // Create MQTT client
    const mqttClient = await this.connectMqtt(deviceId);

    // Interpolate topics
    const businessTopic = template.topicBusiness.replace(/\$\{deviceId\}/g, deviceId);
    const controlTopic = template.topicControl.replace(/\$\{deviceId\}/g, deviceId);
    const heartbeatTopic = template.topicHeartbeat.replace(/\$\{deviceId\}/g, deviceId);

    // Subscribe to control topic
    mqttClient.subscribe(controlTopic);

    // Send online message (LWT will handle offline)
    const onlinePayload = JSON.stringify({
      deviceId,
      status: "online",
      timestamp: new Date().toISOString(),
    });
    mqttClient.publish(heartbeatTopic, onlinePayload, { qos: 1, retain: true });

    // Setup report timer
    const reportInterval = instance.reportIntervalMs ?? template.reportIntervalMs;
    const heartbeatInterval = instance.heartbeatIntervalMs ?? template.heartbeatIntervalMs;

    // Initialize tick values
    const lastTickValue: Record<string, number> = {};
    for (const prop of template.propertySchema) {
      if (prop.type === "number") {
        lastTickValue[prop.name] = prop.defaultValue as number;
      }
    }

    const runtime: DeviceRuntime = {
      deviceId,
      template,
      instance,
      mqttClient,
      reportTimer: undefined,
      heartbeatTimer: undefined,
      isRunning: true,
      lastTickValue,
    };

    // Start reporting
    runtime.reportTimer = setInterval(() => {
      this.generateReport(runtime, businessTopic);
    }, reportInterval);

    // Start heartbeat
    runtime.heartbeatTimer = setInterval(() => {
      this.sendHeartbeat(runtime, heartbeatTopic);
    }, heartbeatInterval);

    // Handle control messages
    mqttClient.on("message", (topic, message) => {
      if (topic === controlTopic) {
        this.handleControlMessage(runtime, message.toString());
      }
    });

    this.devices.set(deviceId, runtime);

    logStructuredEvent("device_started", {
      deviceId,
      templateId: template.id,
      businessTopic,
      controlTopic,
      heartbeatTopic,
    });

    return runtime;
  }

  async stopDevice(deviceId: string): Promise<void> {
    const runtime = this.devices.get(deviceId);
    if (!runtime) {
      throw new Error(`Device ${deviceId} is not running`);
    }

    // Clear timers
    if (runtime.reportTimer) clearInterval(runtime.reportTimer);
    if (runtime.heartbeatTimer) clearInterval(runtime.heartbeatTimer);

    // Send offline message
    const heartbeatTopic = runtime.template.topicHeartbeat.replace(/\$\{deviceId\}/g, deviceId);
    const offlinePayload = JSON.stringify({
      deviceId,
      status: "offline",
      timestamp: new Date().toISOString(),
    });
    runtime.mqttClient.publish(heartbeatTopic, offlinePayload, { qos: 1, retain: true });

    // Disconnect MQTT
    runtime.mqttClient.end(true);

    this.devices.delete(deviceId);

    logStructuredEvent("device_stopped", { deviceId });
  }

  getRunningDevice(deviceId: string): DeviceRuntime | undefined {
    return this.devices.get(deviceId);
  }

  getAllRunningDevices(): DeviceRuntime[] {
    return Array.from(this.devices.values());
  }

  getRunningCount(): number {
    return this.devices.size;
  }

  private async connectMqtt(deviceId: string): Promise<mqtt.MqttClient> {
    return new Promise((resolve, reject) => {
      const opts: mqtt.IClientOptions = {
        clientId: `simulator-${deviceId}-${Date.now()}`,
        host: this.config.brokerHost,
        port: this.config.brokerTcpPort,
        protocol: "mqtt",
        connectTimeout: 5000,
        will: {
          topic: this.config.brokerMode === "internal"
            ? `device/${deviceId}/heartbeat`
            : `device/${deviceId}/heartbeat`,
          payload: JSON.stringify({
            deviceId,
            status: "offline",
            reason: "connection_lost",
            timestamp: new Date().toISOString(),
          }),
          qos: 1,
          retain: true,
        },
      };

      if (this.config.brokerUsername) opts.username = this.config.brokerUsername;
      if (this.config.brokerPassword) opts.password = this.config.brokerPassword;

      const client = mqtt.connect(opts);

      const timeout = setTimeout(() => {
        client.end(true);
        reject(new Error(`MQTT connection timeout for ${deviceId}`));
      }, 8000);

      client.on("connect", () => {
        clearTimeout(timeout);
        logger.info({ deviceId, broker: this.config.brokerHost }, "Device MQTT connected");
        resolve(client);
      });

      client.on("error", (err) => {
        clearTimeout(timeout);
        logger.error({ deviceId, error: err.message }, "Device MQTT connection failed");
        reject(err);
      });
    });
  }

  private generateReport(runtime: DeviceRuntime, topic: string): void {
    const payload: Record<string, unknown> = {
      deviceId: runtime.deviceId,
      timestamp: new Date().toISOString(),
    };

    for (const prop of runtime.template.propertySchema) {
      let value: unknown;

      // Check if there's a runtime param override (from control commands)
      if (runtime.instance.runtimeParams[prop.name] !== undefined) {
        value = runtime.instance.runtimeParams[prop.name];
        if (prop.type === "number" && typeof value === "number") {
          runtime.lastTickValue[prop.name] = value;
        }
      } else if (prop.type === "number") {
        value = runtime.lastTickValue[prop.name] ?? prop.defaultValue;
      } else {
        value = prop.defaultValue;
      }

      payload[prop.name] = value;
    }

    runtime.mqttClient.publish(topic, JSON.stringify(payload), { qos: 1 });

    logStructuredEvent("telemetry_report", {
      deviceId: runtime.deviceId,
      topic,
      payload: JSON.stringify(payload),
    });
  }

  private sendHeartbeat(runtime: DeviceRuntime, topic: string): void {
    const payload = JSON.stringify({
      deviceId: runtime.deviceId,
      status: "online",
      mode: runtime.instance.currentMode,
      timestamp: new Date().toISOString(),
    });

    runtime.mqttClient.publish(topic, payload, { qos: 1 });
  }

  private handleControlMessage(runtime: DeviceRuntime, message: string): void {
    try {
      const command = JSON.parse(message);
      logStructuredEvent("control_message_received", {
        deviceId: runtime.deviceId,
        command: JSON.stringify(command),
      });

      // Process command - update business state and runtime params
      const changes: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(command)) {
        if (key === "deviceId" || key === "timestamp") continue;
        
        // Update runtime params (business state)
        runtime.instance.runtimeParams[key] = value;
        changes[key] = value;

        // Also update lastTickValue for number types so telemetry reflects the change
        const prop = runtime.template.propertySchema.find(p => p.name === key);
        if (prop && prop.type === "number" && typeof value === "number") {
          runtime.lastTickValue[key] = value;
        }
      }

      logStructuredEvent("control_command_applied", {
        deviceId: runtime.deviceId,
        changes: JSON.stringify(changes),
      });
    } catch (err) {
      logger.error({ deviceId: runtime.deviceId, error: (err as Error).message }, "Failed to parse control message");
    }
  }

  async shutdown(): Promise<void> {
    const deviceIds = Array.from(this.devices.keys());
    for (const deviceId of deviceIds) {
      try {
        await this.stopDevice(deviceId);
      } catch (err) {
        logger.error({ deviceId, error: (err as Error).message }, "Error stopping device during shutdown");
      }
    }
  }
}
