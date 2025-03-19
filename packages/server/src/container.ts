import { MemoryEventBus, EventBus } from "./events";
import { WorkflowValidator } from "./workflows/validation/workflow_validator";
import { TaskFactory } from "./workflows/workflow_factory";
import { ServiceManager } from "./services/service_manager";
import { TaskExecutionService } from "./services/task_execution_service";
import { ExecutionService } from "./services/execution_service";
import { WorkflowService } from "./services/workflow_service";

/**
 * Dependency container for the application
 * This provides a centralized place to create and access service instances
 */
class Container {
  private _eventBus: EventBus | null = null;
  private _workflowValidator: WorkflowValidator | null = null;
  private _taskFactory: TaskFactory | null = null;
  private _serviceManager: ServiceManager | null = null;
  private _taskExecutionService: TaskExecutionService | null = null;
  private _executionService: ExecutionService | null = null;
  private _workflowService: WorkflowService | null = null;
  private _initialized = false;

  /**
   * Initialize all services and their dependencies
   */
  async initialize(): Promise<void> {
    if (this._initialized) {
      return;
    }

    // Create basic services that don't have dependencies
    this._eventBus = new MemoryEventBus();
    this._workflowValidator = new WorkflowValidator();
    this._taskFactory = new TaskFactory(this.eventBus);
    this._workflowService = new WorkflowService();

    // Create service manager with dependencies from container
    this._serviceManager = new ServiceManager(
      this.eventBus,
      this.taskFactory,
      this.workflowValidator
    );

    // Initialize service manager first
    await this._serviceManager.initialize();

    // Get services from service manager
    this._taskExecutionService = this._serviceManager.getTaskExecutionService();
    this._executionService = this._serviceManager.getExecutionService();

    this._initialized = true;
    console.log("Container initialized successfully");
  }

  /**
   * Get the event bus instance
   */
  get eventBus(): EventBus {
    if (!this._eventBus) {
      this._eventBus = new MemoryEventBus();
    }
    return this._eventBus;
  }

  /**
   * Get the workflow validator instance
   */
  get workflowValidator(): WorkflowValidator {
    if (!this._workflowValidator) {
      this._workflowValidator = new WorkflowValidator();
    }
    return this._workflowValidator;
  }

  /**
   * Get the task factory instance
   */
  get taskFactory(): TaskFactory {
    if (!this._taskFactory) {
      this._taskFactory = new TaskFactory(this.eventBus);
    }
    return this._taskFactory;
  }

  /**
   * Get the service manager instance
   */
  get serviceManager(): ServiceManager {
    if (!this._serviceManager) {
      this._serviceManager = new ServiceManager(
        this.eventBus,
        this.taskFactory,
        this.workflowValidator
      );
    }
    return this._serviceManager;
  }

  /**
   * Get the task execution service instance
   */
  get taskExecutionService(): TaskExecutionService {
    if (!this._taskExecutionService) {
      if (!this._initialized) {
        throw new Error("Container not initialized. Call initialize() first.");
      }
      throw new Error("TaskExecutionService not available");
    }
    return this._taskExecutionService;
  }

  /**
   * Get the execution service instance
   */
  get executionService(): ExecutionService {
    if (!this._executionService) {
      if (!this._initialized) {
        throw new Error("Container not initialized. Call initialize() first.");
      }
      throw new Error("ExecutionService not available");
    }
    return this._executionService;
  }

  /**
   * Get the workflow service instance
   */
  get workflowService(): WorkflowService {
    if (!this._workflowService) {
      this._workflowService = new WorkflowService();
    }
    return this._workflowService;
  }
}

// Export a singleton container instance
// This is intentional as it serves as our central dependency registry
export const container = new Container();
