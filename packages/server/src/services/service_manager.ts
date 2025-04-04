import { EventBus, EventType } from "../events";
import { TaskRunPersistenceService } from "./task_run_persistence_service";
import { db } from "../db/database";
import { ExecutionService } from "./execution_service";
import { TaskFactory } from "../tasks/task_factory";
import { WorkflowValidator } from "../workflows/validation/workflow_validator";
import { TaskRun } from "../../../shared/types";
import logger, { createContextLogger } from "../lib/logger";
/**
 * Manages the lifecycle and initialization of all application services.
 */
export class ServiceManager {
  private taskRunPersistenceService: TaskRunPersistenceService | null = null;
  private executionService: ExecutionService | null = null;
  private logger = logger.child({ component: "ServiceManager" });

  constructor(
    private readonly eventBus: EventBus,
    private readonly taskFactory: TaskFactory,
    private readonly workflowValidator: WorkflowValidator
  ) {}

  /**
   * Initializes all services and ensures they are properly registered.
   */
  public async initialize(): Promise<void> {
    this.logger.info("Initializing services...");

    // Initialize database first
    await db.initialize();
    this.logger.info("Database initialized");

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

    this.logger.info("Services initialized");

    // Log registered handlers for debugging
    this.logEventHandlerStatus();
  }

  /**
   * Logs the status of all event handlers for diagnostic purposes.
   */
  public logEventHandlerStatus(): void {
    // Get all possible event types from the enum
    const eventTypes = Object.values(EventType);

    this.logger.debug("Event handler registration:");

    // Use the public API to get registered event types
    const registeredTypes = this.eventBus.getRegisteredEventTypes();

    for (const eventType of eventTypes) {
      const isRegistered = registeredTypes.includes(eventType);
      this.logger.debug(
        { eventType, isRegistered, handlerCount: isRegistered ? 1 : 0 },
        `${eventType}: ${isRegistered ? "1" : "0"} handler(s) registered`
      );

      if (!isRegistered) {
        this.logger.warn(
          { eventType },
          `⚠️ No handlers registered for ${eventType}`
        );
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
