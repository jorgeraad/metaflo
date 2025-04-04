# MetaFlo Logging System

This document provides an overview of the structured logging system implemented in the MetaFlo server.

## Key Features

- **Structured JSON Logging**: All logs are emitted in a consistent JSON format for better parsing and analysis
- **Standardized Log Levels**: Proper log levels (trace, debug, info, warn, error, fatal) for different severity of events
- **Component-based Logging**: Each component gets its own logger with component name automatically included
- **Context-enriched Logs**: Support for request IDs and user IDs for better traceability
- **Environment-specific Configuration**: Different log formats for development and production
- **Performance Logging**: Built-in support for timing operations and including duration in logs

## How to Use

### Basic Usage

```typescript
import logger from "./lib/logger";

// Simple logging
logger.info("Server started");
logger.error("An error occurred");

// With structured metadata
logger.info({ userId: "123", action: "login" }, "User logged in");
logger.error({ err: error, resourceId: "abc" }, "Failed to access resource");
```

### Component-specific Logging

```typescript
import logger from "./lib/logger";

// Create a component-specific logger
const componentLogger = logger.child({ component: "ServiceName" });

componentLogger.info("Service initialized");
componentLogger.debug({ config }, "Configuration loaded");
```

### Request Context Logging

```typescript
import { createContextLogger } from "./lib/logger";

// Create a request-scoped logger
const requestLogger = createContextLogger({
  requestId: req.id,
  userId: req.user?.id,
});

requestLogger.info("Request received");
requestLogger.debug({ params: req.params }, "Request parameters");
```

## Log Levels

- **TRACE**: Very detailed information, used only for intensive debugging
- **DEBUG**: Detailed information, typically useful only during development
- **INFO**: General operational information about system progress
- **WARN**: Warning events that might require attention but aren't errors
- **ERROR**: Error events that might still allow the application to continue
- **FATAL**: Very severe events that likely require immediate attention

## Configuration

Set the log level using the `LOG_LEVEL` environment variable:

```
LOG_LEVEL=debug npm run dev   # For more verbose logs
LOG_LEVEL=info npm run start  # For production
```

Default log levels are:

- Development: `debug`
- Production: `info`

## Implementation

The logging system is built on Pino, a high-performance, low-overhead logging library for Node.js. Key implementation files:

- `src/lib/logger.ts` - Core logger implementation
- `src/lib/logging-migration-guide.md` - Guide for migrating from console.log to the new system

## Best Practices

1. **Use the Appropriate Log Level**: Match the log level to the significance of the event
2. **Add Contextual Data**: Include relevant IDs and metadata in structured format
3. **Be Consistent**: Follow the same logging patterns across the codebase
4. **Avoid Sensitive Data**: Never log passwords, tokens, or sensitive user information
5. **Log Actionable Information**: Focus on logging information that helps debugging or monitoring
