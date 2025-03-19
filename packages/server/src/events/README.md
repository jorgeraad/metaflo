# Event-Driven Architecture for Workflow Engine

This directory contains the implementation of an event-driven architecture for the workflow engine. The event system enables decoupling between task execution and persistence operations, allowing for more extensibility and cloud deployment.

## Core Components

### Event Types

The event system is built around a set of standardized events that represent changes in the state of tasks and workflows:

- **TaskStartedEvent**: Emitted when a task begins execution
- **TaskFailedEvent**: Emitted when a task encounters an error
- **WorkflowRunStartedEvent**: Emitted when a workflow run begins
- **WorkflowRunCompletedEvent**: Emitted when a workflow run successfully completes
- **WorkflowRunFailedEvent**: Emitted when a workflow run fails
- **WorkflowTaskReadyEvent**: Emitted when a task is ready to be executed in a workflow
- **WorkflowTaskCompletedEvent**: Emitted when a task in a workflow successfully completes
- **WorkflowTaskFailedEvent**: Emitted when a task in a workflow fails
- **WorkflowInputProcessedEvent**: Emitted when workflow inputs are successfully processed
- **WorkflowOutputProcessedEvent**: Emitted when workflow outputs are processed

All events inherit from a base `Event` interface that provides common properties like id, timestamp, and type.

### Event Bus

The `EventBus` is the central component that facilitates communication between event producers and consumers. It provides:

- **Event emission**: Sending events to registered handlers
- **Event handling**: Registration of handlers for specific event types
- **Error handling**: Isolating failures in individual handlers from affecting others
- **Asynchronous processing**: Non-blocking event handling

## Current Implementations

### MemoryEventBus

The `MemoryEventBus` is an in-memory implementation of the `EventBus` interface, suitable for local development and testing. Events are processed synchronously within the same process.

Key features:

- Event handler registration and removal
- Comprehensive logging of event emission and handling
- Error isolation between handlers
- Detailed test coverage

### Event Factory

The `EventFactory` provides helper methods for creating properly structured events. Using this factory ensures that events have consistent structure and required fields.

## Using the Event System

### Emitting Events

```typescript
import { eventBus, EventFactory } from "../events";

// Using EventFactory to create a properly structured event
const event = EventFactory.createTaskStartedEvent({
  taskId: "task-1",
  workflowRunId: "workflow-1",
  taskType: "PROCESS_DATA",
  taskConfig: {
    /* task configuration */
  },
});

// Emitting the event
await eventBus.emit(event);
```

### Handling Events

```typescript
import { eventBus } from "../events";

// Register a handler for a specific event type
eventBus.on("TASK_COMPLETED", async (event) => {
  // Handle the event
  console.log(`Task ${event.taskId} completed with output:`, event.output);
});

// Remove a handler when no longer needed
eventBus.off("TASK_COMPLETED", myHandler);
```

## Services Using the Event System

The following services are currently integrated with the event system:

- **TaskExecutionService**: Emits task lifecycle events
- **WorkflowExecutionService**: Emits workflow lifecycle events
- **PersistenceService**: Listens for events to persist workflow/task data
- **NotificationService**: Listens for events to send notifications

## Planned Extensions

### CloudEventBus

A planned implementation for cloud environments that will use AWS services:

```typescript
// Future implementation
const cloudEventBus = new CloudEventBus({
  region: "us-west-2",
  eventBusName: "metaflo-events",
});
```

### Planned AWS Integration

- AWS EventBridge for event routing
- AWS Lambda for serverless event handling
- AWS SQS for durable event processing
- AWS SNS for notifications

## Testing

The event system includes comprehensive unit tests to ensure correct behavior:

```bash
# Run all event system tests
npm test -- --testPathPattern=src/events

# Run specific event tests
npm test -- --testPathPattern=memory_event_bus.test.ts
```

## Benefits of Event-Driven Architecture

- **Decoupling**: Components communicate without direct dependencies
- **Scalability**: Easy to scale individual components independently
- **Extensibility**: Add new functionality by adding new event handlers
- **Testing**: Easier to test components in isolation
- **Cloud-Ready**: Facilitates transition to cloud-based deployments
