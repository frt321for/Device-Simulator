import pino from "pino";

export const logger = pino({
  transport: {
    target: "pino-pretty",
    options: {
      colorize: true,
      translateTime: "SYS:standard",
      ignore: "pid,hostname",
    },
  },
  timestamp: pino.stdTimeFunctions.isoTime,
});

export function logEvent(
  eventType: string,
  data: Record<string, unknown> = {},
  level: "info" | "warn" | "error" | "debug" = "info"
) {
  const entry = { eventType, ...data };
  switch (level) {
    case "debug":
      logger.debug(entry);
      break;
    case "warn":
      logger.warn(entry);
      break;
    case "error":
      logger.error(entry);
      break;
    default:
      logger.info(entry);
  }
}

export * from "./buffer.js";
