import { TaskType, TaskInputs, TaskConfig, TaskConfigNew, WorkflowConfigNew } from "../../../shared/types";
import { Task, TaskContext } from "../tasks/task";
import { LlmTask } from "../tasks/llm/llm_task";
import { SearchTask } from "../tasks/search/search_task";
import { LoopTask } from "../tasks/loop/loop_task";
import { WorkflowTask } from "../tasks/workflow/workflow_task";
import { EventBus } from "../events";
import { ExecutionService } from "../services/execution_service";
import { WorkflowValidator } from "./validation/workflow_validator";
import { convertLegacyWorkflow } from "./workflow_converter";
import { AiClient, AiModelType } from "../lib/ai_clients/ai_client";
import { createAiClient } from "../lib/ai_client_factory";
import { SearchClient } from "../lib/search_client";

/**
 * Factory class responsible for creating task instances with unified interface
 */
export class TaskFactory {
  public aiClient: AiClient;
  public searchClient: SearchClient;
  
  constructor(
    private readonly eventBus: EventBus,
    private readonly workflowValidator?: WorkflowValidator,
    private readonly executionService?: ExecutionService,
    aiClient?: AiClient,
    searchClient?: SearchClient
  ) {
    this.aiClient = aiClient || createAiClient(AiModelType.OPENAI_GPT_4O);
    this.searchClient = searchClient || new SearchClient();
  }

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
  createTask(config: TaskConfig | TaskConfigNew, context: TaskContext): Task<any, any> {
    // Convert legacy inputs to reference-based format if needed
    const inputs: TaskInputs = 'inputs' in config && Array.isArray(config.inputs) 
      ? this.convertLegacyInputsToTaskInputs(config.inputs)
      : config.inputs as TaskInputs;
    
    // Make sure we have a valid task type
    const taskType = config.type;

    switch (taskType) {
      case TaskType.LLM:
        return new LlmTask(
          config.id, 
          inputs, 
          context,
          AiModelType.OPENAI_GPT_4O,
          this.aiClient
        );
      case TaskType.SEARCH:
        return new SearchTask(
          config.id, 
          inputs, 
          context,
          this.searchClient
        );
      case TaskType.LOOP:
        return new LoopTask(config.id, inputs as any, context);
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
        throw new Error(`Unknown task type: ${String(taskType)}`);
    }
  }

  /**
   * Creates task instances for all tasks in a workflow
   * @param config Workflow configuration
   * @param parentContext Parent task context
   * @returns Array of task instances
   */
  createTasks(config: WorkflowConfigNew, parentContext: TaskContext): Task<any, any>[] {
    return config.tasks.map(taskConfig => {
      const taskContext: TaskContext = {
        rootTaskRunId: parentContext.rootTaskRunId,
        taskRunId: `${parentContext.taskRunId}_${taskConfig.id}`,
        parentTaskRunId: parentContext.taskRunId,
      };
      
      return this.createTask(taskConfig, taskContext);
    });
  }

  /**
   * Converts legacy parameter mappings to reference-based format
   */
  private convertLegacyInputsToReferenceBased(config: TaskConfig): TaskInputs {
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
  
  /**
   * Converts legacy parameter mappings to the new TaskInputs format
   * @param inputs Legacy parameter mappings array
   * @returns TaskInputs object with reference-based parameters
   */
  convertLegacyInputsToTaskInputs(inputs: any[]): TaskInputs {
    const taskInputs: TaskInputs = {};
    
    for (const input of inputs) {
      if (input.value !== undefined) {
        // Static value
        taskInputs[input.parameterName] = {
          type: 'value',
          value: input.value
        };
      } else if (input.valueId) {
        // Reference to another value (simplified conversion for now)
        taskInputs[input.parameterName] = {
          type: 'reference',
          reference: `args.${input.valueId}`
        };
      }
    }
    
    return taskInputs;
  }
}