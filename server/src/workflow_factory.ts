import { WorkflowConfig } from '../../shared/types';
import { WorkflowEngine } from './model/workflow';
import { workflowValidator } from '../../shared/workflow_validator';
import * as fs from 'fs/promises';
import { WorkflowValidationError } from '../../shared/errors';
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
  async fromWorkflowJsonString(json: string): Promise<WorkflowEngine> {
    const config = JSON.parse(json) as WorkflowConfig;
    await workflowValidator.validateWorkflow(config);
    return new WorkflowEngine(config, this);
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
  async fromConfig(config: WorkflowConfig): Promise<WorkflowEngine> {
    await workflowValidator.validateWorkflow(config);
    return new WorkflowEngine(config, this);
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
