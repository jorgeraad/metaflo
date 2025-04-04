import { MemoryEventBus, EventBus } from "./events";
import { WorkflowValidator } from "./workflows/validation/workflow_validator";
import { TaskFactory } from "./tasks/task_factory";
import { ServiceManager } from "./services/service_manager";
import { ExecutionService } from "./services/execution_service";
import { WorkflowService } from "./services/workflow_service";
import logger from "./lib/logger";

/**
 * Dependency container for the application
 * This provides a centralized place to create and access service instances
 */
class Container {
  private _eventBus: EventBus | null = null;
  private _workflowValidator: WorkflowValidator | null = null;
  private _taskFactory: TaskFactory | null = null;
  private _serviceManager: ServiceManager | null = null;
  private _executionService: ExecutionService | null = null;
  private _workflowService: WorkflowService | null = null;
  private _initialized = false;
  private logger = logger.child({ component: "Container" });

  /**
   * Initialize all services and their dependencies
   */
  async initialize(): Promise<void> {
    if (this._initialized) {
      return;
    }

    this.logger.info("Starting container initialization");

    // Create basic services that don't have dependencies
    this._eventBus = new MemoryEventBus();
    this._workflowValidator = new WorkflowValidator();

    // Create TaskFactory with required dependencies
    this._taskFactory = new TaskFactory(this.eventBus);
    this._workflowService = new WorkflowService();

    this.logger.debug("Core service instances created");

    // Create service manager with dependencies from container
    this._serviceManager = new ServiceManager(
      this.eventBus,
      this.taskFactory,
      this.workflowValidator
    );

    this.logger.debug("Service manager created, initializing services");

    // Initialize service manager first
    await this._serviceManager.initialize();

    // Get services from service manager
    this._executionService = this._serviceManager.getExecutionService();

    // We don't need to set ExecutionService on TaskFactory anymore
    // The TaskFactory implementation has been updated

    this._initialized = true;
    this.logger.info("Container initialization completed successfully");
  }

  /**
   * Get the event bus instance
   */
  get eventBus(): EventBus {
    if (!this._eventBus) {
      this.logger.debug("Creating new EventBus instance");
      this._eventBus = new MemoryEventBus();
    }
    return this._eventBus;
  }

  /**
   * Get the workflow validator instance
   */
  get workflowValidator(): WorkflowValidator {
    if (!this._workflowValidator) {
      this.logger.debug("Creating new WorkflowValidator instance");
      this._workflowValidator = new WorkflowValidator();
    }
    return this._workflowValidator;
  }

  /**
   * Get the task factory instance
   */
  get taskFactory(): TaskFactory {
    if (!this._taskFactory) {
      this.logger.debug("Creating new TaskFactory instance");
      // Create TaskFactory with event bus
      this._taskFactory = new TaskFactory(this.eventBus);
    }
    return this._taskFactory;
  }

  /**
   * Get the service manager instance
   */
  get serviceManager(): ServiceManager {
    if (!this._serviceManager) {
      this.logger.debug("Creating new ServiceManager instance");
      this._serviceManager = new ServiceManager(
        this.eventBus,
        this.taskFactory,
        this.workflowValidator
      );
    }
    return this._serviceManager;
  }

  /**
   * Get the execution service instance
   */
  get executionService(): ExecutionService {
    if (!this._executionService) {
      if (!this._initialized) {
        this.logger.error("Container not initialized");
        throw new Error("Container not initialized. Call initialize() first.");
      }
      this.logger.error("ExecutionService not available");
      throw new Error("ExecutionService not available");
    }
    return this._executionService;
  }

  /**
   * Get the workflow service instance
   */
  get workflowService(): WorkflowService {
    if (!this._workflowService) {
      this.logger.debug("Creating new WorkflowService instance");
      this._workflowService = new WorkflowService();
    }
    return this._workflowService;
  }
}

// Export a singleton container instance
// This is intentional as it serves as our central dependency registry
export const container = new Container();
