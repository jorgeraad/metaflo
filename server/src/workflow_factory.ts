import { LlmTask } from './tasks/llm_task';
import { SearchTask } from './tasks/search_task';
import { Task, TaskConfig, TaskInputs, TaskOutputs } from './tasks/task';
import { WorkflowEngine, WorkflowConfig } from './model/workflow';
import { WorkflowValidationError } from './errors';
import Ajv from "ajv";
import * as fs from 'fs/promises';
import * as path from 'path';

export class WorkflowFactory {
  private async loadSchema(): Promise<object> {
    const schemaPath = path.join(__dirname, '../config/workflow-schema.json');
    const schemaContent = await fs.readFile(schemaPath, 'utf-8');
    return JSON.parse(schemaContent);
  }

  async fromWorkflowJsonFile(filePath: string): Promise<WorkflowEngine> {
    const content = await fs.readFile(filePath, 'utf-8');
    return this.fromWorkflowJsonString(content);
  }

  async fromWorkflowJsonString(jsonString: string): Promise<WorkflowEngine> {
    // Parse and validate the workflow definition
    const definition = JSON.parse(jsonString) as WorkflowConfig;
    return this.fromWorkflowConfig(definition);
  }

  async fromWorkflowConfig(workflowConfig: WorkflowConfig): Promise<WorkflowEngine> {
    const schema = await this.loadSchema();
    const ajv = new Ajv();
    const validate = ajv.compile(schema);

    if (!validate(workflowConfig)) {
      throw new WorkflowValidationError(`Invalid workflow definition: ${JSON.stringify(validate.errors)}`);
    }

    // Create all tasks
    const tasks: Task[] = [];
    for (const taskDef of workflowConfig.tasks) {
      try {
        const task = this.createTask(taskDef);
        tasks.push(task);
      } catch (error) {
        throw new WorkflowValidationError(
          `Error creating task "${taskDef.id}": ${error instanceof Error ? error.message : String(error)}`
        );
      }
    }

    // Create and return the workflow
    try {
      return new WorkflowEngine(
        workflowConfig.inputs,
        workflowConfig.outputs,
        tasks
      );
    } catch (error) {
      throw new WorkflowValidationError(
        `Error creating workflow: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  toJson(workflow: WorkflowEngine): WorkflowConfig {
    const taskDefs: TaskConfig[] = workflow.tasks.map(task => ({
      id: task.id,
      type: task instanceof LlmTask ? 'LLM' : 'SEARCH',
      inputs: task.inputParameterMappings,
      outputs: task.outputParameterMappings
    }));

    return {
      id: `workflow-${Date.now()}`, // Generate a default ID if none exists
      inputs: workflow.inputMappings,
      outputs: workflow.outputMappings,
      tasks: taskDefs
    };
  }

  createWorkflow(config: WorkflowConfig): WorkflowEngine {
    this.validateConfig(config);

    const tasks = config.tasks.map(taskConfig => {
      return this.createTask(taskConfig);
    });

    return new WorkflowEngine(
      config.inputs,
      config.outputs,
      tasks
    );
  }

  private validateConfig(config: WorkflowConfig): void {
    if (!config.id) {
      throw new WorkflowValidationError('Workflow config missing id');
    }
    if (!Array.isArray(config.inputs)) {
      throw new WorkflowValidationError('Workflow config missing inputs array');
    }
    if (!Array.isArray(config.outputs)) {
      throw new WorkflowValidationError('Workflow config missing outputs array');
    }
    if (!Array.isArray(config.tasks)) {
      throw new WorkflowValidationError('Workflow config missing tasks array');
    }

    // Validate that tasks have unique IDs
    const taskIds = new Set<string>();
    for (const task of config.tasks) {
      if (taskIds.has(task.id)) {
        throw new WorkflowValidationError(`Duplicate task ID: ${task.id}`);
      }
      taskIds.add(task.id);
    }

    // Validate value IDs are unique across workflow inputs and task outputs
    this.validateValueIdsAreUnique(config);
  }

  private validateValueIdsAreUnique(config: WorkflowConfig): void {
    const valueProducers = new Map<string, string>();

    // Register workflow inputs
    for (const input of config.inputs) {
      valueProducers.set(input.valueId, 'workflow-input');
    }

    // Register task outputs
    for (const task of config.tasks) {
      for (const output of task.outputs) {
        const existingProducer = valueProducers.get(output.valueId);
        if (existingProducer) {
          throw new WorkflowValidationError(
            `Value ${output.valueId} is produced by multiple sources: ${existingProducer} and task ${task.id}`
          );
        }
        valueProducers.set(output.valueId, `task-${task.id}`);
      }
    }

    // Validate that every task input and workflow output has a producer
    // Check task inputs
    for (const task of config.tasks) {
      for (const input of task.inputs) {
        // Skip static values
        if ('value' in input && input.value !== undefined) {
          continue;
        }

        if (!valueProducers.has(input.valueId)) {
          throw new WorkflowValidationError(
            `Task ${task.id} requires input ${input.valueId} which is not produced by any workflow input or task output`
          );
        }
      }
    }

    // Check workflow outputs
    for (const output of config.outputs) {
      if (!valueProducers.has(output.valueId)) {
        throw new WorkflowValidationError(
          `Workflow output ${output.valueId} is not produced by any workflow input or task output`
        );
      }
    }
  }

  private createTask(config: { id: string, type: string, inputs: any[], outputs: any[] }): Task {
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
}
