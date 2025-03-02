import { WorkflowEngine, WorkflowConfig } from './model/workflow';
import { WorkflowValidationError } from './errors';
import * as fs from 'fs/promises';
import { workflowValidator } from './workflow_validator';
import { Task, TaskConfig } from './tasks/task';
import { LlmTask } from './tasks/llm_task';
import { SearchTask } from './tasks/search_task';

/**
 * Factory class responsible for creating workflow instances
 */
export class WorkflowFactory {
  /**
   * Create a workflow from a file path
   */
  async fromWorkflowJsonFile(filePath: string): Promise<WorkflowEngine> {
    try {
      const content = await fs.readFile(filePath, 'utf-8');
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
  fromWorkflowJsonString(jsonString: string): WorkflowEngine {
    try {
      const definition = JSON.parse(jsonString) as WorkflowConfig;
      return this.fromWorkflowConfig(definition);
    } catch (error) {
      throw new WorkflowValidationError(
        `Error parsing workflow JSON: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  /**
   * Create a task instance based on its configuration
   */
  createTask(config: TaskConfig): Task<any, any> {
    switch (config.type) {
      case 'LLM':
        return new LlmTask(
          config.id,
          config.inputs,
          config.outputs
        );
      case 'SEARCH':
        return new SearchTask(
          config.id,
          config.inputs,
          config.outputs
        );
      default:
        throw new Error(`Unknown task type: ${config.type}`);
    }
  }

  /**
   * Create a workflow from a config object
   * This is the main method for creating workflows
   */
  fromWorkflowConfig(config: WorkflowConfig): WorkflowEngine {
    // Validate the workflow configuration
    workflowValidator.validateWorkflow(config);

    try {
      return new WorkflowEngine(config, this);
    } catch (error) {
      throw new WorkflowValidationError(
        `Error creating workflow: ${error instanceof Error ? error.message : String(error)}`
      );
    }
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
