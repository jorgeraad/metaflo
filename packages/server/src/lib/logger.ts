import pino from "pino";
import { randomUUID } from "crypto";

// Define log configuration based on environment
const getLogConfig = () => {
  const env = process.env.NODE_ENV || "development";

  if (env === "development") {
    return {
      level: process.env.LOG_LEVEL || "debug",
      transport: {
        target: "pino-pretty",
        options: {
          colorize: true,
          translateTime: "SYS:standard",
          ignore: "pid,hostname",
        },
      },
    };
  }

  if (env === "test") {
    return {
      level: "silent",
    };
  }

  return {
    level: process.env.LOG_LEVEL || "info",
    // In production, output as JSON for better parsing by log aggregation tools
  };
};

// Create the base logger instance
export const baseLogger = pino({
  ...getLogConfig(),
  timestamp: true,
  base: {
    env: process.env.NODE_ENV,
    service: "metaflo-server",
  },
});

// Define context interface for structured logging
export interface LogContext {
  requestId?: string;
  userId?: string;
}

/**
 * Creates a request-scoped logger with context information
 *
 * @param context Optional context information to include with every log entry
 * @returns A child logger with the provided context
 */
export const createContextLogger = (context: Partial<LogContext> = {}) => {
  return baseLogger.child({
    requestId: context.requestId || randomUUID(),
    ...context,
  });
};

// Default logger instance for general use
const logger = baseLogger;

/**
 * Logger utility for the MetaFlo application
 *
 * Usage:
 * - logger.trace({ context }, 'Detailed debugging information')
 * - logger.debug({ data }, 'Debugging information')
 * - logger.info({ workflowId }, 'Workflow started')
 * - logger.warn({ taskId }, 'Task retried')
 * - logger.error({ err, taskId }, 'Task failed')
 * - logger.fatal({ err }, 'Application crash')
 *
 * For request-scoped logging:
 * const reqLogger = createContextLogger({ requestId, userId });
 * reqLogger.info('Request received');
 */
export default logger;
