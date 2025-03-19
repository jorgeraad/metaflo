import { TaskType } from "../../../shared/types";
import { Task, TaskConfig } from "../tasks/task";
import { LlmTask } from "../tasks/llm/llm_task";
import { SearchTask } from "../tasks/search/search_task";
import { LoopTask } from "../tasks/loop/loop_task";
import { WorkflowTask } from "../tasks/workflow/workflow_task";
import { EventBus } from "src/events";

/**
 * Factory class responsible for creating workflow instances
 */
export class TaskFactory {
  constructor(private readonly eventBus: EventBus) {}

  /**
   * Create a task instance based on its configuration
   */
  createTask(config: TaskConfig): Task<any, any> {
    switch (config.type) {
      case TaskType.LLM:
        return new LlmTask(config.id, config.inputs, config.outputs);
      case TaskType.SEARCH:
        return new SearchTask(config.id, config.inputs, config.outputs);
      case TaskType.LOOP:
        return new LoopTask(config.id, config.inputs, config.outputs);
      case TaskType.WORKFLOW:
        return new WorkflowTask(
          config.id,
          config.inputs,
          config.outputs,
          this.eventBus
        );
      default:
        throw new Error(`Unknown task type: ${config.type}`);
    }
  }
}
