import { Config } from "../config/index.js";
import { logger, logEvent } from "../logger/index.js";
import mqtt from "mqtt";
import { Aedes } from "aedes";
import { createServer as createMqttServer } from "aedes-server-factory";
import http from "http";
import WebSocket from "ws";
import { EventEmitter } from "events";

export interface BrokerInfo {
  mode: "external" | "internal";
  host: string;
  tcpPort: number;
  wsPort: number;
  wsUrl: string;
  connected: boolean;
  lastTestAt?: string;
}

export class BrokerManager extends EventEmitter {
  private config: Config;
  private internalBroker?: Aedes;
  private internalServer?: http.Server;
  private internalWsServer?: WebSocket.Server;
  private info: BrokerInfo;

  constructor(config: Config) {
    super();
    this.config = config;
    this.info = {
      mode: config.brokerMode,
      host: config.brokerHost,
      tcpPort: config.brokerTcpPort,
      wsPort: config.brokerWsPort,
      wsUrl: config.brokerWsUrl,
      connected: false,
    };
  }

  async start(): Promise<void> {
    if (this.config.brokerMode === "external") {
      await this.startExternal();
    } else {
      await this.startInternal();
    }
    logEvent("broker_started", this.getInfo());
  }

  private async startExternal(): Promise<void> {
    logger.info(
      { host: this.config.brokerHost, tcpPort: this.config.brokerTcpPort },
      "Connecting to external broker"
    );

    return new Promise((resolve, reject) => {
      const opts: mqtt.IClientOptions = {
        host: this.config.brokerHost,
        port: this.config.brokerTcpPort,
        protocol: "mqtt",
        connectTimeout: 5000,
        reconnectPeriod: 0,
      };

      if (this.config.brokerUsername) {
        opts.username = this.config.brokerUsername;
      }
      if (this.config.brokerPassword) {
        opts.password = this.config.brokerPassword;
      }

      const client = mqtt.connect(opts);

      const timeout = setTimeout(() => {
        client.end(true);
        reject(new Error("External broker connection timeout after 5s"));
      }, 8000);

      client.on("connect", () => {
        clearTimeout(timeout);
        this.info.connected = true;
        this.info.lastTestAt = new Date().toISOString();
        this.info.wsUrl = this.config.brokerWsUrl;
        client.end(true);
        logger.info(
          { mode: "external", host: this.config.brokerHost, wsUrl: this.config.brokerWsUrl },
          "External broker connected successfully"
        );
        resolve();
      });

      client.on("error", (err) => {
        clearTimeout(timeout);
        client.end(true);
        logger.error({ mode: "external", error: err.message }, "External broker connection failed");
        reject(err);
      });
    });
  }

  private async startInternal(): Promise<void> {
    logger.info(
      { tcpPort: this.config.internalBrokerTcpPort, wsPort: this.config.internalBrokerWsPort },
      "Starting internal broker (aedes) with TCP + WebSocket"
    );

    return new Promise((resolve, reject) => {
      try {
        this.internalBroker = new Aedes();

        // TCP server
        this.internalServer = createMqttServer(this.internalBroker);
        this.internalServer.listen(this.config.internalBrokerTcpPort, this.config.brokerHost, () => {
          logger.info({ port: this.config.internalBrokerTcpPort }, "Internal broker TCP listener ready");
        });

        // WebSocket server (manual implementation)
        const wsHttpServer = http.createServer();
        this.internalWsServer = new WebSocket.Server({
          server: wsHttpServer,
          path: "/mqtt",
        });

        this.internalWsServer.on("connection", (socket, req) => {
          const stream = WebSocket.createWebSocketStream(socket, { encoding: "utf8" });
          (this.internalBroker as any).handleStream(stream, req);
        });

        wsHttpServer.listen(this.config.internalBrokerWsPort, this.config.brokerHost, () => {
          logger.info({ port: this.config.internalBrokerWsPort }, "Internal broker WS listener ready");
          this.info.connected = true;
          this.info.mode = "internal";
          this.info.wsPort = this.config.internalBrokerWsPort;
          this.info.wsUrl = `ws://${this.config.brokerHost}:${this.config.internalBrokerWsPort}/mqtt`;
          this.info.lastTestAt = new Date().toISOString();
          resolve();
        });

        this.internalBroker.on("error", (err) => {
          logger.error({ error: err.message }, "Internal broker error");
          reject(err);
        });
      } catch (err) {
        reject(err);
      }
    });
  }

  async tryFallback(): Promise<void> {
    if (this.config.brokerMode === "external") {
      logger.warn("External broker unavailable, falling back to internal broker");
      this.info.mode = "internal";
      this.info.wsPort = this.config.internalBrokerWsPort;
      this.info.wsUrl = `ws://${this.config.brokerHost}:${this.config.internalBrokerWsPort}/mqtt`;
      await this.startInternal();
      logEvent("broker_fallback", { from: "external", to: "internal" });
    }
  }

  getInfo(): BrokerInfo {
    return { ...this.info };
  }

  async testConnection(): Promise<{ success: boolean; message: string; wsUrl: string }> {
    if (this.info.mode === "internal") {
      return {
        success: this.info.connected,
        message: this.info.connected ? "Internal broker is running" : "Internal broker not started",
        wsUrl: this.info.wsUrl,
      };
    }

    // Test external connection
    return new Promise((resolve) => {
      const opts: mqtt.IClientOptions = {
        host: this.config.brokerHost,
        port: this.config.brokerTcpPort,
        protocol: "mqtt",
        connectTimeout: 3000,
        reconnectPeriod: 0,
      };
      if (this.config.brokerUsername) opts.username = this.config.brokerUsername;
      if (this.config.brokerPassword) opts.password = this.config.brokerPassword;

      const client = mqtt.connect(opts);
      const timeout = setTimeout(() => {
        client.end(true);
        resolve({ success: false, message: "Connection timeout", wsUrl: this.config.brokerWsUrl });
      }, 5000);

      client.on("connect", () => {
        clearTimeout(timeout);
        client.end(true);
        this.info.connected = true;
        this.info.lastTestAt = new Date().toISOString();
        resolve({ success: true, message: "Connected successfully", wsUrl: this.config.brokerWsUrl });
      });

      client.on("error", () => {
        clearTimeout(timeout);
        client.end(true);
        resolve({ success: false, message: "Connection failed", wsUrl: this.config.brokerWsUrl });
      });
    });
  }

  async close(): Promise<void> {
    if (this.internalBroker) {
      this.internalBroker.close();
    }
    if (this.internalServer) {
      await new Promise<void>((resolve) => this.internalServer!.close(() => resolve()));
    }
    if (this.internalWsServer) {
      await new Promise<void>((resolve) => {
        this.internalWsServer!.close(() => {
          this.internalWsServer!.server.close(() => resolve());
        });
      });
    }
    logEvent("broker_stopped", { mode: this.info.mode });
  }
}
