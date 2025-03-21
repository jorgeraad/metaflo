import { TaskType } from "../../../shared/types";
import { Task, TaskConfig, TaskContext } from "../tasks/task";
import { LlmTask } from "../tasks/llm/llm_task";
import { SearchTask } from "../tasks/search/search_task";
import { LoopTask } from "../tasks/loop/loop_task";
import { WorkflowTask } from "../tasks/workflow/workflow_task";
import { EventBus } from "../events";
import { ExecutionService } from "../services/execution_service";
import { WorkflowValidator } from "./validation/workflow_validator";

/**
 * Factory class responsible for creating workflow instances
 */
export class TaskFactory {
  constructor(
    private readonly eventBus: EventBus,
    private readonly workflowValidator?: WorkflowValidator,
    private readonly executionService?: ExecutionService
  ) {}

  /**
   * Set the execution service instance.
   * This is needed to resolve circular dependency between ExecutionService and TaskFactory.
   */
  setExecutionService(executionService: ExecutionService): void {
    (this as any).executionService = executionService;
  }

  /**
   * Create a task instance based on its configuration
   */
  createTask(config: TaskConfig, context: TaskContext): Task<any, any> {
    switch (config.type) {
      case TaskType.LLM:
        return new LlmTask(config.id, config.inputs, config.outputs, context);
      case TaskType.SEARCH:
        return new SearchTask(
          config.id,
          config.inputs,
          config.outputs,
          context
        );
      case TaskType.LOOP:
        return new LoopTask(config.id, config.inputs, config.outputs, context);
      case TaskType.WORKFLOW:
        return new WorkflowTask(
          config.id,
          config.inputs,
          config.outputs,
          this.eventBus,
          this, // Pass the factory itself for nested task creation
          context,
          this.workflowValidator ?? new WorkflowValidator()
        );
      default:
        throw new Error(`Unknown task type: ${config.type}`);
    }
  }
}
