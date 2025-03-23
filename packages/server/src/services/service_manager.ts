import { EventBus, EventType } from "../events";
import { TaskRunPersistenceService } from "./task_run_persistence_service";
import { db } from "../db/database";
import { ExecutionService } from "./execution_service";
import { TaskFactory } from "../tasks/task_factory";
import { WorkflowValidator } from "../workflows/validation/workflow_validator";
import { TaskRun } from "../../../shared/types";
/**
 * Manages the lifecycle and initialization of all application services.
 */
export class ServiceManager {
  private taskRunPersistenceService: TaskRunPersistenceService | null = null;
  private executionService: ExecutionService | null = null;

  constructor(
    private readonly eventBus: EventBus,
    private readonly taskFactory: TaskFactory,
    private readonly workflowValidator: WorkflowValidator
  ) {}

  /**
   * Initializes all services and ensures they are properly registered.
   */
  public async initialize(): Promise<void> {
    console.log("Initializing services...");

    // Initialize database first
    await db.initialize();
    console.log("Database initialized");

    // Initialize services using injected dependencies
    this.taskRunPersistenceService = new TaskRunPersistenceService(
      this.eventBus
    );

    this.executionService = new ExecutionService(
      this.taskFactory,
      this.eventBus,
      this.workflowValidator
    );

    // Give a small delay to ensure all event handlers are registered
    await new Promise((resolve) => setTimeout(resolve, 100));

    console.log("Services initialized");

    // Log registered handlers for debugging
    this.logEventHandlerStatus();
  }

  /**
   * Logs the status of all event handlers for diagnostic purposes.
   */
  public logEventHandlerStatus(): void {
    // Get all possible event types from the enum
    const eventTypes = Object.values(EventType);

    console.log("Event handler registration:");

    // Use the public API to get registered event types
    const registeredTypes = this.eventBus.getRegisteredEventTypes();

    for (const eventType of eventTypes) {
      const isRegistered = registeredTypes.includes(eventType);
      console.log(
        `${eventType}: ${isRegistered ? "1" : "0"} handler(s) registered`
      );

      if (!isRegistered) {
        console.warn(`⚠️ No handlers registered for ${eventType}`);
      }
    }
  }

  // Getters for services
  getTaskRunPersistenceService(): TaskRunPersistenceService {
    if (!this.taskRunPersistenceService) {
      throw new Error(
        "TaskRunPersistenceService not initialized. Call initialize() first."
      );
    }
    return this.taskRunPersistenceService;
  }

  getExecutionService(): ExecutionService {
    if (!this.executionService) {
      throw new Error(
        "ExecutionService not initialized. Call initialize() first."
      );
    }
    return this.executionService;
  }
}
