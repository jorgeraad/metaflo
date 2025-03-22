import { TaskType, TaskInputs } from "../../../shared/types";
import { WorkflowConfigNew, TaskConfigNew } from "../../../shared/types_new";
import { TaskContext } from "./task";
import { TaskBase } from "./task_new";
import { LlmTaskNew } from "./llm/llm_task_new";
import { SearchTaskNew } from "./search/search_task_new";
import { WorkflowTaskNew } from "./workflow/workflow_task_new";
import { AiClient, AiModelType } from "../lib/ai_clients/ai_client";
import { createAiClient } from "../lib/ai_client_factory";
import { SearchClient } from "../lib/search_client";
import { EventBus } from "../events";

/**
 * Factory for creating task instances using the reference-based parameter system
 */
export class TaskFactoryNew {
  private aiClient: AiClient;
  private searchClient: SearchClient;
  
  /**
   * Creates a new task factory
   * @param eventBus Event bus for task events
   * @param aiClient Optional AI client for LLM tasks
   * @param searchClient Optional search client for search tasks
   */
  constructor(
    private eventBus: EventBus,
    aiClient?: AiClient,
    searchClient?: SearchClient
  ) {
    this.aiClient = aiClient || createAiClient(AiModelType.OPENAI_GPT_4O);
    this.searchClient = searchClient || new SearchClient();
  }
  
  /**
   * Creates a task instance based on task configuration
   * @param config Task configuration
   * @param context Task execution context
   * @returns Task instance
   */
  createTask(config: TaskConfigNew, context: TaskContext): TaskBase {
    switch (config.type) {
      case TaskType.LLM:
        return new LlmTaskNew(
          config.id,
          config.inputs,
          context,
          this.aiClient
        );
        
      case TaskType.SEARCH:
        return new SearchTaskNew(
          config.id,
          config.inputs,
          context,
          this.searchClient
        );
        
      case TaskType.WORKFLOW:
        return new WorkflowTaskNew(
          config.id,
          config.inputs,
          context,
          this.eventBus,
          this
        );
        
      // Loop task is not implemented yet
      case TaskType.LOOP:
        throw new Error("Loop task not implemented yet in the reference-based system");
        
      default:
        throw new Error(`Unknown task type: ${config.type}`);
    }
  }
  
  /**
   * Creates task instances for all tasks in a workflow
   * @param config Workflow configuration
   * @param parentContext Parent task context
   * @returns Array of task instances
   */
  createTasks(config: WorkflowConfigNew, parentContext: TaskContext): TaskBase[] {
    return config.tasks.map(taskConfig => {
      const taskContext: TaskContext = {
        rootTaskRunId: parentContext.rootTaskRunId,
        taskRunId: `${parentContext.taskRunId}_${taskConfig.id}`,
        parentTaskRunId: parentContext.taskRunId,
      };
      
      return this.createTask(taskConfig, taskContext);
    });
  }
}