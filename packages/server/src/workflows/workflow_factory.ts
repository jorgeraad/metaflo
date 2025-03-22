import { TaskType, TaskInputs } from "../../../shared/types";
import { Task, TaskContext } from "../tasks/task";
import { LlmTask } from "../tasks/llm/llm_task";
import { SearchTask } from "../tasks/search/search_task";
import { LoopTask } from "../tasks/loop/loop_task";
import { WorkflowTask } from "../tasks/workflow/workflow_task";
import { EventBus } from "../events";
import { ExecutionService } from "../services/execution_service";
import { WorkflowValidator } from "./validation/workflow_validator";
import { convertLegacyWorkflow } from "./workflow_converter";
import { TaskConfig } from "../../../shared/types";

/**
 * Factory class responsible for creating workflow task instances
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
   * This supports both legacy (parameter mappings) and new (reference-based) format
   */
  createTask(config: TaskConfig, context: TaskContext): Task<any, any> {
    // Convert legacy inputs to reference-based format
    const inputs = this.convertInputsToReferenceBased(config);

    switch (config.type) {
      case TaskType.LLM:
        return new LlmTask(config.id, inputs, context);
      case TaskType.SEARCH:
        return new SearchTask(config.id, inputs, context);
      case TaskType.LOOP:
        return new LoopTask(config.id, inputs, context);
      case TaskType.WORKFLOW:
        return new WorkflowTask(
          config.id,
          inputs,
          context,
          this.eventBus,
          this, // Pass the factory itself for nested task creation
          this.workflowValidator ?? new WorkflowValidator()
        );
      default:
        throw new Error(`Unknown task type: ${config.type}`);
    }
  }

  /**
   * Converts legacy parameter mappings to reference-based format
   */
  private convertInputsToReferenceBased(config: TaskConfig): TaskInputs {
    const inputs: TaskInputs = {};
    
    // Process input mappings
    for (const input of config.inputs) {
      // If there's a value, create a value parameter
      if (input.value !== undefined) {
        inputs[input.parameterName] = {
          type: 'value',
          value: input.value
        };
      } else {
        // Otherwise, create a reference parameter
        inputs[input.parameterName] = {
          type: 'reference',
          reference: `args.${input.valueId}`
        };
      }
    }
    
    return inputs;
  }
}