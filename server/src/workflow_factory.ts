import { Workflow } from "./model/workflow";
import { LlmTask } from "./tasks/llm_task";
import { SearchTask } from "./tasks/search_task";
import { ParameterMapping, Task } from "./tasks/task";
import Ajv from "ajv";
import * as fs from 'fs/promises';
import * as path from 'path';

interface WorkflowDefinition {
  id: string;
  inputs: ParameterMapping[];
  outputs: ParameterMapping[];
  tasks: TaskDefinition[];
}

interface TaskDefinition {
  id: string;
  type: 'LLM' | 'SEARCH';
  dependsOn: string[];
  inputs: ParameterMapping[];
  outputs: ParameterMapping[];
}

export class WorkflowFactory {
  private static async loadSchema(): Promise<object> {
    const schemaPath = path.join(__dirname, '../config/workflow-schema.json');
    const schemaContent = await fs.readFile(schemaPath, 'utf-8');
    return JSON.parse(schemaContent);
  }

  static async fromJsonFile(filePath: string): Promise<Workflow> {
    const content = await fs.readFile(filePath, 'utf-8');
    return WorkflowFactory.fromJsonString(content);
  }

  static async fromJsonString(jsonString: string): Promise<Workflow> {
    // Parse and validate the workflow definition
    const definition = JSON.parse(jsonString) as WorkflowDefinition;

    const schema = await WorkflowFactory.loadSchema();
    const ajv = new Ajv();
    const validate = ajv.compile(schema);

    if (!validate(definition)) {
      throw new Error(`Invalid workflow definition: ${JSON.stringify(validate.errors)}`);
    }

    // Create a map to store tasks by ID for dependency resolution
    const tasksById = new Map<string, Task>();

    // First pass: Create all tasks without dependencies
    for (const taskDef of definition.tasks) {
      const task = WorkflowFactory.createTask(taskDef);
      tasksById.set(taskDef.id, task);
    }

    // Second pass: Set up dependencies
    const tasks: Task[] = [];
    for (const taskDef of definition.tasks) {
      const task = tasksById.get(taskDef.id)!;
      const dependencies = taskDef.dependsOn.map(depId => {
        const depTask = tasksById.get(depId);
        if (!depTask) {
          throw new Error(`Task ${taskDef.id} depends on non-existent task ${depId}`);
        }
        return depTask;
      });
      // Create a new task instance with the resolved dependencies
      tasks.push(WorkflowFactory.createTask(taskDef, dependencies));
    }

    // Create and return the workflow
    return new Workflow(
      definition.inputs,
      definition.outputs,
      tasks
    );
  }

  static toJson(workflow: Workflow): WorkflowDefinition {
    const taskDefs: TaskDefinition[] = workflow.tasks.map(task => ({
      id: task.id,
      type: task instanceof LlmTask ? 'LLM' : 'SEARCH',
      dependsOn: task.dependsOn.map(dep => dep.id),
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

  private static createTask(taskDef: TaskDefinition, dependencies: Task[] = []): Task {
    switch (taskDef.type) {
      case 'LLM':
        return new LlmTask(
          taskDef.id,
          dependencies,
          taskDef.inputs,
          taskDef.outputs
        );
      case 'SEARCH':
        return new SearchTask(
          taskDef.id,
          dependencies,
          taskDef.inputs,
          taskDef.outputs
        );
      default:
        throw new Error(`Unknown task type: ${taskDef.type}`);
    }
  }
}
