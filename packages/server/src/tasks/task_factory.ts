import {
  TaskType,
  TaskInputs,
  TaskConfig,
  WorkflowConfig,
} from "../../../shared/types";
import { TaskContext } from "./task";
import { Task } from "./task";
import { LlmTask } from "./llm/llm_task";
import { SearchTask } from "./search/search_task";
import { WorkflowTask } from "./workflow/workflow_task";
import { ForEachTask } from "./for_each/for_each_task";
import { AiClient, AiModelType } from "../lib/ai_clients/ai_client";
import { createAiClient } from "../lib/ai_client_factory";
import { SearchClient } from "../lib/search_client";
import { EventBus } from "../events";
import { WorkflowValidator } from "../workflows/validation/workflow_validator";
import { WorkflowStateRegistry } from "../workflows/workflow_state_registry";
import { TaskFactoryLike } from "../workflows/workflow_executor";

// Import all task schemas to ensure they are registered
import "./workflow/workflow_schemas";
import "./search/search_schemas";
import "./llm/llm_schemas";
import "./for_each/for_each_schemas";

/**
 * Factory for creating task instances
 */
export class TaskFactory implements TaskFactoryLike {
  /**
   * Creates a new task factory
   * @param eventBus Event bus for task events
   * @param workflowStateRegistry Registry for workflow states
   * @param workflowValidator Optional workflow validator for workflow tasks
   */
  constructor(
    private eventBus: EventBus,
    private workflowStateRegistry: WorkflowStateRegistry,
    private readonly workflowValidator: WorkflowValidator
  ) {}

  /**
   * Creates a task instance based on task configuration (supports both old and new formats)
   * @param config Task configuration
   * @param context Task execution context
   * @returns Task instance
   */
  createTask(
    config: TaskConfig | TaskConfig,
    context: TaskContext
  ): Task<any, any> {
    const id = config.id;
    const type = config.type;

    // Handle legacy TaskConfig with array-based inputs/outputs
    const inputs: TaskInputs =
      "inputs" in config && Array.isArray(config.inputs)
        ? this.convertLegacyInputsToTaskInputs(config.inputs)
        : (config.inputs as TaskInputs);

    switch (type) {
      case TaskType.LLM:
        return new LlmTask(
          id,
          inputs,
          context,
          // TODO: Make this configurable
          AiModelType.GEMINI_2_FLASH,
          createAiClient(AiModelType.GEMINI_2_FLASH)
        );

      case TaskType.SEARCH:
        return new SearchTask(id, inputs, context, new SearchClient());

      case TaskType.WORKFLOW:
        return new WorkflowTask(
          id,
          inputs,
          context,
          this.eventBus,
          this,
          this.workflowValidator,
          this.workflowStateRegistry
        );

      case TaskType.FOR_EACH:
        return new ForEachTask(
          id,
          inputs,
          context,
          this.eventBus,
          this,
          this.workflowValidator,
          this.workflowStateRegistry
        );

      // Loop task
      case TaskType.LOOP:
        throw new Error(
          "Loop task not fully implemented yet in the reference-based system"
        );

      default:
        throw new Error(`Unknown task type: ${type}`);
    }
  }

  /**
   * Creates task instances for all tasks in a workflow
   * @param config Workflow configuration
   * @param parentContext Parent task context
   * @returns Array of task instances
   */
  createTasks(
    config: WorkflowConfig,
    parentContext: TaskContext
  ): Task<any, any>[] {
    return config.tasks.map((taskConfig) => {
      const taskContext: TaskContext = {
        rootTaskRunId: parentContext.rootTaskRunId,
        taskRunId: `${parentContext.taskRunId}_${taskConfig.id}`,
        parentTaskRunId: parentContext.taskRunId,
      };

      return this.createTask(taskConfig, taskContext);
    });
  }

  /**
   * Converts legacy parameter mappings to the new TaskInputs format
   * @param inputs Legacy parameter mappings array
   * @returns TaskInputs object with reference-based parameters
   */
  private convertLegacyInputsToTaskInputs(inputs: any[]): TaskInputs {
    const taskInputs: TaskInputs = {};

    for (const input of inputs) {
      if (input.value !== undefined) {
        // Static value
        taskInputs[input.parameterName] = {
          type: "value",
          value: input.value,
        };
      } else if (input.valueId) {
        // Reference to another value (simplified conversion for now)
        taskInputs[input.parameterName] = {
          type: "reference",
          reference: `args.${input.valueId}`,
        };
      }
    }

    return taskInputs;
  }
}
