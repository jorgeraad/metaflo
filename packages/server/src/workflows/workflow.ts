import { Task } from "../tasks/task";
import { WorkflowConfig, Value, ParameterMapping } from "../../../shared/types";
import { workflowValidator } from "./validation/workflow_validator";
import { WorkflowFactory } from "./workflow_factory";
import { WorkflowValidationError, WorkflowExecutionError } from "../errors";
import { EventBus, EventFactory, eventBus, EventType } from "../events";

export { WorkflowConfig } from "../../../shared/types";

export class WorkflowEngine {
  public valueStore: Map<string, Value>;
  public pendingTasks: Map<string, Task<any, any>>;
  public waitingForValues: Map<string, Set<string>>;
  public completedTasks: Set<string>;
  public runningTasks: Set<string>;
  public readonly workflowRunId: string;
  private readonly workflowId: string;
  private startTime: Date | null = null;

  // Promise resolvers for workflow completion
  private resolveWorkflow: ((value: Value[]) => void) | null = null;
  private rejectWorkflow: ((reason?: any) => void) | null = null;

  readonly inputMappings: ParameterMapping[];
  readonly outputMappings: ParameterMapping[];
  readonly tasks: Task<any, any>[];

  // Use the existing EventBus
  private eventBus: EventBus;

  constructor(
    readonly config: WorkflowConfig,
    private factory: WorkflowFactory,
    workflowRunId?: string,
    customEventBus?: EventBus
  ) {
    // Static validation of workflow structure was done in the factory, but we call it again to be safe
    workflowValidator.validateWorkflow(config);

    this.valueStore = new Map();
    this.pendingTasks = new Map();
    this.waitingForValues = new Map();
    this.completedTasks = new Set();
    this.runningTasks = new Set();
    this.workflowRunId = workflowRunId || "unknown";
    this.workflowId = config.id || "unknown";

    // Use provided event bus or default to global
    this.eventBus = customEventBus || eventBus;

    // Store config mappings
    this.inputMappings = config.inputs;
    this.outputMappings = config.outputs;

    // Create task instances from config
    this.tasks = this.createTasksFromConfig(config);

    // Initialize and validate static input values at workflow creation time
    this.initializeStaticValues();
  }

  /**
   * Create task instances from the workflow configuration
   */
  private createTasksFromConfig(config: WorkflowConfig): Task<any, any>[] {
    // Static input validation is now done in WorkflowValidator
    return config.tasks.map((taskDef) => this.factory.createTask(taskDef));
  }

  /**
   * Initialize static values from task input mappings at workflow creation time
   */
  private initializeStaticValues(): void {
    // Initialize any static values from task input mappings
    for (const task of this.tasks) {
      for (const mapping of task.inputParameterMappings) {
        // Only initialize static values that have a defined value
        if ("value" in mapping && mapping.value !== undefined) {
          // Store static values in the value store for future validation
          this.valueStore.set(mapping.valueId, {
            metadata: {
              id: mapping.valueId,
              description: mapping.description || "Static value",
            },
            value: mapping.value,
          });
        }
      }
    }
  }

  public setupTaskDependencies(): void {
    this.pendingTasks.clear();
    this.waitingForValues.clear();

    // Add all tasks to pending tasks map
    for (const task of this.tasks) {
      this.pendingTasks.set(task.id, task);
    }

    // For each task, determine which values it's waiting for
    for (const task of this.tasks) {
      for (const inputMapping of task.inputParameterMappings) {
        const valueId = inputMapping.valueId;

        // Skip if there's a static value defined
        if ("value" in inputMapping && inputMapping.value !== undefined) {
          continue;
        }

        // If this value isn't in the store yet, add task to waiting list
        if (!this.valueStore.has(valueId)) {
          if (!this.waitingForValues.has(valueId)) {
            this.waitingForValues.set(valueId, new Set());
          }
          this.waitingForValues.get(valueId)!.add(task.id);
        }
      }
    }
  }

  private canTaskStart(task: Task<any, any>): boolean {
    // Check if all required input values are available
    for (const inputMapping of task.inputParameterMappings) {
      // Skip if input has a static value
      if ("value" in inputMapping && inputMapping.value !== undefined) {
        continue;
      }
      // If any required value is missing, task cannot start
      if (!this.valueStore.has(inputMapping.valueId)) {
        return false;
      }
    }
    return true;
  }

  public findReadyTasks(): Task<any, any>[] {
    const readyTasks: Task<any, any>[] = [];
    for (const [taskId, task] of this.pendingTasks.entries()) {
      if (
        !this.runningTasks.has(taskId) &&
        !this.completedTasks.has(taskId) &&
        this.canTaskStart(task)
      ) {
        readyTasks.push(task);
      }
    }
    return readyTasks;
  }

  /**
   * Finds tasks that are ready to run and emits events for them.
   */
  public findAndEmitReadyTasks(): void {
    console.log(`[Workflow Engine] Finding ready tasks...`);
    const readyTasks = this.findReadyTasks();
    console.log(`[Workflow Engine] Found ${readyTasks.length} ready tasks`);

    // Emit events for each ready task
    for (const task of readyTasks) {
      // Find the task definition from the config based on task.id
      const taskDef = this.config.tasks.find((t) => t.id === task.id);

      // Emit task ready event to signal that this task can be executed
      this.eventBus.emit(
        EventFactory.createWorkflowTaskReadyEvent({
          taskId: task.id,
          workflowRunId: this.workflowRunId,
          taskType: taskDef?.type || "unknown",
        })
      );
    }

    // If no tasks are ready and we've processed all tasks, workflow is done
    if (readyTasks.length === 0) {
      if (this.pendingTasks.size === 0 && this.runningTasks.size === 0) {
        this.completeWorkflow();
      } else if (this.runningTasks.size === 0) {
        this.failWorkflow(
          new WorkflowExecutionError(
            `Workflow could not complete. Tasks were never executed.`
          )
        );
      }
    }
  }

  /**
   * Execute a task and update the workflow state. This method is called by the ExecutionService.
   */
  public async startTask(task: Task<any, any>): Promise<void> {
    this.runningTasks.add(task.id);
    try {
      // Find the task definition from the config based on task.id
      const taskDef = this.config.tasks.find((t) => t.id === task.id);

      console.log(`[Workflow Engine] Executing task ${task.id}`);

      // Make sure workflowRunId is available to tasks
      if (this.workflowRunId && !this.valueStore.has("__workflowRunId__")) {
        this.valueStore.set("__workflowRunId__", {
          metadata: {
            id: "__workflowRunId__",
            description: "Internal workflow run ID",
          },
          value: this.workflowRunId,
        });
      }

      const result = await task.execute(this.valueStore);
      // Add outputs to value store
      result.forEach((value) => {
        console.log(
          `[Workflow Engine] Task ${task.id} produced value: ${value.metadata.id}`
        );
        this.valueStore.set(value.metadata.id, value);
      });
      // Mark task as completed
      this.completedTasks.add(task.id);
      this.runningTasks.delete(task.id);
      this.pendingTasks.delete(task.id);
    } catch (error) {
      console.error(
        `[Workflow Engine] Task ${task.id} failed execution:`,
        error
      );
      this.runningTasks.delete(task.id);

      const enhancedError = new Error(
        `Task execution failed for task "${task.id}": ${
          error instanceof Error ? error.message : String(error)
        }`
      );
      if (error instanceof Error) {
        enhancedError.stack = error.stack;
      }
      throw enhancedError;
    }
  }

  /**
   * Completes the workflow by resolving the evaluate promise with the workflow outputs.
   */
  private completeWorkflow(): void {
    console.log(`[Workflow Engine] Workflow complete, preparing outputs`);

    try {
      // Map final outputs using output mappings
      console.log(`[Workflow Engine] Mapping workflow outputs`);
      const outputs = this.outputMappings.map((mapping) => {
        const value = this.valueStore.get(mapping.valueId);
        if (!value) {
          throw new WorkflowExecutionError(
            `No value found for workflow output ${mapping.valueId}`
          );
        }
        return value;
      });

      // Resolve the promise if it exists
      if (this.resolveWorkflow) {
        this.resolveWorkflow(outputs);
      }
    } catch (error) {
      // If we fail during output mapping, fail the workflow
      this.failWorkflow(error as Error);
    }
  }

  /**
   * Fails the workflow by rejecting the evaluate promise with the given error.
   */
  private failWorkflow(error: Error): void {
    console.error(`[Workflow Engine] Workflow failed:`, error);

    if (this.rejectWorkflow) {
      this.rejectWorkflow(error);
    }
  }

  async evaluate(inputs: Value[]): Promise<Value[]> {
    console.log(
      `[Workflow Engine] Starting workflow evaluation with ${inputs.length} inputs`
    );
    try {
      this.startTime = new Date();

      // Don't reset the entire valueStore as it already contains static values
      // Instead, remove only dynamic values (those that are not from static inputs)
      const staticValueIds = new Set<string>();
      for (const task of this.tasks) {
        for (const mapping of task.inputParameterMappings) {
          if ("value" in mapping && mapping.value !== undefined) {
            staticValueIds.add(mapping.valueId);
          }
        }
      }

      // Clear non-static values from previous runs
      for (const valueId of Array.from(this.valueStore.keys())) {
        if (!staticValueIds.has(valueId)) {
          this.valueStore.delete(valueId);
        }
      }

      this.completedTasks.clear();
      this.runningTasks.clear();

      // Collect task outputs for validation
      const taskOutputMap = new Map<string, ParameterMapping[]>();
      this.tasks.forEach((task) => {
        taskOutputMap.set(task.id, task.outputParameterMappings);
      });

      // Validate dynamic workflow inputs
      workflowValidator.validateWorkflowInputs(
        inputs,
        this.inputMappings,
        this.config.tasks
      );

      // Initialize value store with workflow inputs
      inputs.forEach((input, index) => {
        const mapping = this.inputMappings[index];
        if (!mapping) {
          throw new WorkflowValidationError(
            `No mapping found for workflow input at index ${index}`
          );
        }
        console.log(
          `[Workflow Engine] Setting input value: ${mapping.valueId}`
        );
        this.valueStore.set(mapping.valueId, {
          metadata: {
            id: mapping.valueId,
            description: mapping.description,
          },
          value: input.value,
        });
      });

      // Set up the task dependencies based on values
      this.setupTaskDependencies();

      // Find initially ready tasks and emit events for them
      this.findAndEmitReadyTasks();

      // Return a promise that will be resolved when the workflow is complete
      return new Promise<Value[]>((resolve, reject) => {
        this.resolveWorkflow = resolve;
        this.rejectWorkflow = reject;
      });
    } catch (error) {
      console.error(`[Workflow Engine] Workflow evaluation failed:`, error);

      // Emit workflow run failed event
      const workflowFailedEvent = EventFactory.createWorkflowRunFailedEvent({
        workflowRunId: this.workflowRunId,
        error: error instanceof Error ? error.message : String(error),
      });

      await this.eventBus.emit(workflowFailedEvent);
      throw error;
    }
  }
}
