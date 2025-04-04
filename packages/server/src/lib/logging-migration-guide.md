# Logging Migration Guide

This document provides guidance on how to migrate from using `console.log` to the new structured logging system based on Pino.

## Basic Usage

### Before

```typescript
console.log("Starting service...");
console.error("Error during initialization:", error);
console.warn("Resource not found:", id);
```

### After

```typescript
import logger from "../lib/logger";

// For component-specific logging, create a child logger
const componentLogger = logger.child({ component: "ServiceName" });

// Use appropriate log levels
componentLogger.info("Starting service...");
componentLogger.error({ err: error }, "Error during initialization");
componentLogger.warn({ resourceId: id }, "Resource not found");
```

## Adding Context to Logs

### Before

```typescript
console.log(`Processing workflow ${workflowId}`);
console.error(`Task ${taskId} failed with error:`, error);
```

### After

```typescript
// Include structured data as first argument
logger.info({ workflowId }, "Processing workflow");
logger.error({ taskId, err: error }, "Task failed");

// For request-scoped logging
import { createContextLogger } from "../lib/logger";

const requestLogger = createContextLogger({
  requestId: req.id,
  userId: req.user?.id,
});

requestLogger.info("Request received");
requestLogger.debug({ params: req.params }, "Request parameters");
```

## Error Handling

### Before

```typescript
try {
  // code that might throw
} catch (error) {
  console.error("Operation failed:", error);
  throw new Error(`Failed to complete operation: ${error.message}`);
}
```

### After

```typescript
try {
  // code that might throw
} catch (error) {
  logger.error(
    {
      err: error,
      operation: "operationName",
      // Add relevant context data
      entityId: id,
    },
    "Operation failed"
  );

  throw new Error(`Failed to complete operation: ${(error as Error).message}`);
}
```

## Performance Logging

### Before

```typescript
console.log("Starting long operation...");
const startTime = Date.now();
// ... operation ...
const endTime = Date.now();
console.log(`Operation completed in ${endTime - startTime}ms`);
```

### After

```typescript
logger.info("Starting long operation...");
const startTime = process.hrtime();
// ... operation ...
const [seconds, nanoseconds] = process.hrtime(startTime);
const durationMs = (seconds * 1000 + nanoseconds / 1e6).toFixed(3);
logger.info({ durationMs }, "Operation completed");
```

## Class Implementation

For classes, add a logger as a class property:

```typescript
import logger from "../lib/logger";

export class MyService {
  private logger = logger.child({ component: "MyService" });

  async initialize(): Promise<void> {
    this.logger.info("Initializing service...");
    // ...
    this.logger.debug({ config }, "Service configuration loaded");
  }

  async processItem(item: any): Promise<void> {
    this.logger.info({ itemId: item.id }, "Processing item");
    try {
      // processing logic
    } catch (error) {
      this.logger.error(
        { err: error, itemId: item.id },
        "Error processing item"
      );
      throw error;
    }
  }
}
```

## Log Levels

Use the appropriate log level for each situation:

- **TRACE**: Extremely detailed information for tracing code execution
- **DEBUG**: Detailed information useful during development and debugging
- **INFO**: General operational information about system progress
- **WARN**: Potentially harmful situations that might require attention
- **ERROR**: Error events that might still allow the application to continue
- **FATAL**: Very severe error events that likely require immediate attention

## Environment Configuration

The log level can be set using the `LOG_LEVEL` environment variable:

```
LOG_LEVEL=debug npm run dev   # For more verbose logs
LOG_LEVEL=info npm run start  # For production
```

Default log levels are:

- Development: `debug`
- Production: `info`
