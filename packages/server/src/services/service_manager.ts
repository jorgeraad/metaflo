import { EventBus, EventType, MemoryEventBus } from "../events";
import { TaskRunPersistenceService } from "./task_run_persistence_service";
import { db } from "../db/database";
import { ExecutionService } from "./execution_service";
import { TaskFactory } from "../tasks/task_factory";
import { WorkflowValidator } from "../workflows/validation/workflow_validator";
import { WorkflowStateRegistry } from "../workflows/workflow_state_registry";
import { WorkflowService } from "./workflow_service";
import logger from "../lib/logger";

/**
 * Central service manager for the application
 * Manages the lifecycle and access to all application services
 */
export class ServiceManager {
  private logger = logger.child({ component: "ServiceManager" });

  /**
   * Creates a new ServiceManager with all required dependencies
   */
  constructor(
    private readonly _eventBus: EventBus,
    private readonly _workflowValidator: WorkflowValidator,
    private readonly _taskFactory: TaskFactory,
    private readonly _taskRunPersistenceService: TaskRunPersistenceService,
    private readonly _executionService: ExecutionService,
    private readonly _workflowService: WorkflowService,
    private readonly _workflowStateRegistry: WorkflowStateRegistry
  ) {
    this.logger.info("ServiceManager created with all dependencies");
    this.logEventHandlerStatus();
  }

  /**
   * Get the event bus instance
   */
  get eventBus(): EventBus {
    return this._eventBus;
  }

  /**
   * Get the workflow validator instance
   */
  get workflowValidator(): WorkflowValidator {
    return this._workflowValidator;
  }

  /**
   * Get the task factory instance
   */
  get taskFactory(): TaskFactory {
    return this._taskFactory;
  }

  /**
   * Get the execution service instance
   */
  get executionService(): ExecutionService {
    return this._executionService;
  }

  /**
   * Get the workflow service instance
   */
  get workflowService(): WorkflowService {
    return this._workflowService;
  }

  /**
   * Get the workflow state registry instance
   */
  get workflowStateRegistry(): WorkflowStateRegistry {
    return this._workflowStateRegistry;
  }

  /**
   * Get the task run persistence service instance
   */
  get taskRunPersistenceService(): TaskRunPersistenceService {
    return this._taskRunPersistenceService;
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
}

/**
 * Creates and initializes a new ServiceManager with all dependencies
 * @returns A fully initialized ServiceManager
 */
export async function createServiceManager(): Promise<ServiceManager> {
  const smLogger = logger.child({ component: "ServiceManagerFactory" });
  smLogger.info("Creating ServiceManager with all dependencies");

  // Initialize database first
  await db.initialize();
  smLogger.info("Database initialized");

  // Create basic services that don't have dependencies
  const eventBus = new MemoryEventBus();
  const workflowValidator = new WorkflowValidator();
  const workflowStateRegistry = new WorkflowStateRegistry();
  const workflowService = new WorkflowService();

  // Create TaskFactory with required dependencies
  const taskFactory = new TaskFactory(
    eventBus,
    workflowStateRegistry,
    workflowValidator
  );

  smLogger.debug("Core service instances created");

  // Initialize services
  const taskRunPersistenceService = new TaskRunPersistenceService(eventBus);

  const executionService = new ExecutionService(
    taskFactory,
    eventBus,
    workflowValidator,
    workflowStateRegistry
  );

  // Give a small delay to ensure all event handlers are registered
  await new Promise((resolve) => setTimeout(resolve, 100));

  // Create the ServiceManager with all dependencies
  const serviceManager = new ServiceManager(
    eventBus,
    workflowValidator,
    taskFactory,
    taskRunPersistenceService,
    executionService,
    workflowService,
    workflowStateRegistry
  );

  smLogger.info("ServiceManager created successfully");
  return serviceManager;
}

// Export a singleton ServiceManager promise
// This allows async initialization while maintaining a singleton pattern
export const serviceManagerPromise = createServiceManager();

// Helper function to get the ServiceManager instance
export async function getServiceManager(): Promise<ServiceManager> {
  return serviceManagerPromise;
}
