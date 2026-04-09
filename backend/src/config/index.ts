import { z } from "zod";
import path from "path";

const configSchema = z.object({
  port: z.coerce.number().int().min(1).max(65535).default(3001),
  host: z.string().default("0.0.0.0"),
  dbPath: z.string().default("./data/iot-simulator.db"),
  brokerMode: z.enum(["external", "internal"]).default("external"),
  brokerHost: z.string().default("127.0.0.1"),
  brokerTcpPort: z.coerce.number().int().min(1).max(65535).default(1883),
  brokerWsPort: z.coerce.number().int().min(1).max(65535).default(8083),
  brokerWsUrl: z.string().url().default("ws://127.0.0.1:8083/mqtt"),
  brokerUsername: z.string().default(""),
  brokerPassword: z.string().default(""),
  internalBrokerTcpPort: z.coerce.number().int().min(1).max(65535).default(1884),
  internalBrokerWsPort: z.coerce.number().int().min(1).max(65535).default(8084),
  appVersion: z.string().default("0.1.0"),
});

export type Config = z.infer<typeof configSchema>;

export function loadConfig(): Config {
  const raw = {
    port: process.env.PORT,
    host: process.env.HOST,
    dbPath: process.env.DB_PATH,
    brokerMode: process.env.BROKER_MODE,
    brokerHost: process.env.BROKER_HOST,
    brokerTcpPort: process.env.BROKER_TCP_PORT,
    brokerWsPort: process.env.BROKER_WS_PORT,
    brokerWsUrl: process.env.BROKER_WS_URL,
    brokerUsername: process.env.BROKER_USERNAME,
    brokerPassword: process.env.BROKER_PASSWORD,
    internalBrokerTcpPort: process.env.INTERNAL_BROKER_TCP_PORT,
    internalBrokerWsPort: process.env.INTERNAL_BROKER_WS_PORT,
    appVersion: process.env.APP_VERSION,
  };

  const result = configSchema.safeParse(raw);

  if (!result.success) {
    console.error("❌ Configuration validation failed:");
    for (const error of result.error.errors) {
      console.error(`  - ${error.path.join(".")}: ${error.message}`);
    }
    process.exit(1);
  }

  const config = result.data;

  // Resolve dbPath relative to backend project root (parent of src/)
  if (!path.isAbsolute(config.dbPath)) {
    config.dbPath = path.resolve(__dirname, "../..", config.dbPath);
  }

  return config;
}

export function summarizeConfig(config: Config): string {
  return [
    "📋 Configuration Summary:",
    `  Server:        http://${config.host}:${config.port}`,
    `  Database:      ${config.dbPath}`,
    `  Broker Mode:   ${config.brokerMode}`,
    `  Broker Host:   ${config.brokerHost}`,
    `  Broker TCP:    ${config.brokerTcpPort}`,
    `  Broker WS URL: ${config.brokerWsUrl}`,
    `  App Version:   ${config.appVersion}`,
  ].join("\n");
}
