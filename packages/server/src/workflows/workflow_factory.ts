import { WorkflowConfig, TaskType } from "../../../shared/types";
import { WorkflowEngine } from "./workflow";
import { workflowValidator } from "./validation/workflow_validator";
import * as fs from "fs/promises";
import { WorkflowValidationError } from "../../../shared/errors";
import { Task, TaskConfig } from "../tasks/task";
import { LlmTask } from "../tasks/llm/llm_task";
import { SearchTask } from "../tasks/search/search_task";
import { LoopTask } from "../tasks/loop/loop_task";
import { WorkflowTask } from "../tasks/workflow/workflow_task";

/**
 * Factory class responsible for creating workflow instances
 */
export class WorkflowFactory {
  /**
   * Create a workflow from a file path
   */
  async fromWorkflowJsonFile(filePath: string): Promise<WorkflowEngine> {
    try {
      const content = await fs.readFile(filePath, "utf-8");
      return this.fromWorkflowJsonString(content);
    } catch (error) {
      throw new WorkflowValidationError(
        `Error loading workflow file: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  /**
   * Create a workflow from a JSON string
   */
  async fromWorkflowJsonString(json: string): Promise<WorkflowEngine> {
    const config = JSON.parse(json) as WorkflowConfig;
    workflowValidator.validateWorkflow(config);
    return new WorkflowEngine(config, this);
  }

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
        return new WorkflowTask(config.id, config.inputs, config.outputs, this);
      default:
        throw new Error(`Unknown task type: ${config.type}`);
    }
  }

  /**
   * Create a workflow from a config object
   * This is the main method for creating workflows
   */
  async fromConfig(
    config: WorkflowConfig,
    workflowRunId?: string
  ): Promise<WorkflowEngine> {
    workflowValidator.validateWorkflow(config);
    return new WorkflowEngine(config, this, workflowRunId);
  }

  /**
   * Convert a workflow instance back to a config object
   */
  toJson(workflow: WorkflowEngine): WorkflowConfig {
    return workflow.config;
  }
}

// Export a singleton instance for easy use
export const workflowFactory = new WorkflowFactory();
