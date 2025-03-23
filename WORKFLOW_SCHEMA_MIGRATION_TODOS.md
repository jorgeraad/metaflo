# Workflow Schema Migration To-Do List

This document breaks down the migration into small, incremental tasks that can be tackled one by one. Each task is designed to maintain a working system at all points during the migration.

## Phase 1: Core Types and Schema Definitions [✓]

### 1.1. Define Basic Reference Types [✓]

- [✓] Create `ParameterReference` interface in shared/types.ts
  ```typescript
  export interface ParameterReference {
    reference: string;
  }
  ```
- [✓] Create `ParameterValue` interface in shared/types.ts
  ```typescript
  export interface ParameterValue {
    value: any;
  }
  ```
- [✓] Create union type for parameter inputs
  ```typescript
  export type ParameterInput = ParameterReference | ParameterValue;
  ```

### 1.2. Create Reference Parser/Resolver Utility [✓]

- [✓] Create new file `src/utils/reference_resolver.ts`
- [✓] Implement `parseReference` function to split reference strings
  ```typescript
  export function parseReference(reference: string): {
    scope: string;
    path: string[];
  } {
    const [scope, ...pathParts] = reference.split(".");
    return { scope, path: pathParts };
  }
  ```
- [✓] Implement `resolvePath` helper function
  ```typescript
  function resolvePath(obj: any, path: string[]): any {
    return path.reduce(
      (current, part) =>
        current && typeof current === "object" ? current[part] : undefined,
      obj
    );
  }
  ```
- [✓] Add test cases for reference parsing and path resolution

### 1.3. Define New Workflow Structure Types [✓]

- [✓] Create `ArgumentDefinition` interface in shared/types.ts
  ```typescript
  export interface ArgumentDefinition {
    description: string;
  }
  ```
- [✓] Create `TaskInputs` type for task parameter definition
  ```typescript
  export interface TaskInputs {
    [parameterName: string]: ParameterInput;
  }
  ```
- [✓] Create `ReturnMapping` interface for workflow outputs
  ```typescript
  export interface ReturnMapping {
    description: string;
    reference: string;
  }
  ```

### 1.4. Update Schema Validation [✓]

- [✓] Create validation schema for references in workflow_schema.ts
  ```typescript
  export const referenceSchema = z.object({
    reference: z
      .string()
      .regex(/^(args|tasks)\.[a-zA-Z0-9_]+(\.[a-zA-Z0-9_]+)*$/),
  });
  ```
- [✓] Create validation schema for parameter values
  ```typescript
  export const parameterValueSchema = z.object({
    value: z.any(),
  });
  ```
- [✓] Create union schema for parameter inputs
  ```typescript
  export const parameterInputSchema = z.union([
    referenceSchema,
    parameterValueSchema,
  ]);
  ```
- [✓] Add test cases for parameter validation

## Phase 2: Execution Context and State Management [✓]

### 2.1. Define Execution Context Interface [✓]

- [✓] Create `ExecutionContext` interface in workflow_state.ts
  ```typescript
  export interface ExecutionContext {
    args: Record<string, any>;
    taskOutputs: Map<string, Record<string, any>>;
  }
  ```
- [✓] Add function to resolve references using execution context

  ```typescript
  export function resolveReference(
    reference: string,
    context: ExecutionContext
  ): any {
    const { scope, path } = parseReference(reference);

    if (scope === "args") {
      return resolvePath(context.args, path);
    } else if (scope === "tasks") {
      const [taskId, ...outputPath] = path;
      const taskOutput = context.taskOutputs.get(taskId);
      if (!taskOutput) return undefined;
      return resolvePath(taskOutput, outputPath);
    }

    return undefined;
  }
  ```

- [✓] Write unit tests for reference resolution with various scenarios

### 2.2. Create Simplified WorkflowState Class [✓]

- [✓] Create new implementation of `WorkflowState` class (don't modify existing yet)

  ```typescript
  export class WorkflowStateNew {
    private workflowArgs: Record<string, any> = {};
    private taskOutputs: Map<string, Record<string, any>> = new Map();
    private pendingTasks = new Map<string, Task<any, any>>();
    private readyTasks = new Set<string>();
    private runningTasks = new Set<string>();
    private completedTasks = new Set<string>();
    private failedTasks = new Set<string>();

    getExecutionContext(): ExecutionContext {
      return {
        args: this.workflowArgs,
        taskOutputs: this.taskOutputs,
      };
    }

    // Add additional methods as needed
  }
  ```

### 2.3. Add Dependency Management Based on References [✓]

- [✓] Add method to extract task dependencies from input references

  ```typescript
  private extractDependenciesFromInputs(inputs: TaskInputs): Set<string> {
    const dependencies = new Set<string>();

    for (const input of Object.values(inputs)) {
      if ("reference" in input) {
        const { scope, path } = parseReference(input.reference);
        if (scope === 'tasks') {
          dependencies.add(path[0]); // First part after 'tasks.' is the task ID
        }
      }
    }

    return dependencies;
  }
  ```

- [✓] Implement task readiness detection based on reference dependencies

  ```typescript
  private isTaskReady(taskId: string): boolean {
    const dependencies = this.taskDependencies.get(taskId) || new Set();

    for (const depTaskId of dependencies) {
      if (!this.completedTasks.has(depTaskId)) {
        return false;
      }
    }

    return true;
  }
  ```

## Phase 3: Task Base Class Update [✓]

### 3.1. Create New Task Interface [✓]

- [✓] Create new Task interface without modifying original Task class
  ```typescript
  export interface TaskNew<TInputs = any, TOutputs = any> {
    id: string;
    inputs: TaskInputs;
    execute(context: ExecutionContext): Promise<Record<string, any>>;
    run(inputs: Record<string, any>): Promise<Record<string, any>>;
    getTaskType(): TaskType;
  }
  ```

### 3.2. Implement Reference-Based Task Execution [✓]

- [✓] Create new method for resolving input references

  ```typescript
  async resolveInputs(context: ExecutionContext): Promise<Record<string, any>> {
    const resolvedInputs = {} as Record<string, any>;

    for (const [paramName, paramInput] of Object.entries(this.inputs)) {
      if ("value" in paramInput) {
        resolvedInputs[paramName] = paramInput.value;
      } else if ("reference" in paramInput) {
        const resolvedValue = resolveReference(paramInput.reference, context);
        if (resolvedValue === undefined) {
          throw new Error(`Reference "${paramInput.reference}" could not be resolved for task ${this.id}`);
        }
        resolvedInputs[paramName] = resolvedValue;
      }
    }

    return resolvedInputs;
  }
  ```

- [✓] Create new execute method using execution context

  ```typescript
  async executeWithContext(context: ExecutionContext): Promise<Record<string, any>> {
    const taskInputs = await this.resolveInputs(context);

    // Execute task and validate outputs
    let result;
    try {
      result = await this.run(taskInputs);
      // Validation to be added
    } catch (error) {
      throw new Error(
        `Task execution failed for ${String(this.getTaskType())} task ${this.id}: ${error instanceof Error ? error.message : String(error)}`
      );
    }

    return result;
  }
  ```

## Phase 4: Task Type Implementation Updates [✓]

### 4.1. Update LLM Task for New Parameter System [✓]

- [✓] Create new LLM task that implements the new interface

  ```typescript
  export class LlmTaskNew implements TaskNew {
    constructor(
      readonly id: string,
      readonly inputs: TaskInputs,
      private context: TaskContext,
      private aiClient: AiClient
    ) {}

    getTaskType(): TaskType {
      return TaskType.LLM;
    }

    async run(inputs: Record<string, any>): Promise<Record<string, any>> {
      const mainQuery = inputs.mainQuery || "";
      const content = inputs.content || "";

      const prompt = createPromptText(mainQuery, content, this.getTaskType());
      const response = await this.aiClient.getCompletion(prompt);

      return {
        generatedContent: response.content,
        metadata: response.metadata || {},
      };
    }

    async execute(context: ExecutionContext): Promise<Record<string, any>> {
      const taskInputs = await this.resolveInputs(context);
      return this.run(taskInputs);
    }

    // Copy resolveInputs method from above
  }
  ```

### 4.2. Update Search Task [✓]

- [✓] Create new Search task implementation with similar pattern
  ```typescript
  export class SearchTaskNew implements TaskNew {
    // Similar implementation to LlmTaskNew
  }
  ```

### 4.3. Create Simple Workflow Task [✓]

- [✓] Create basic workflow task implementation

  ```typescript
  export class WorkflowTaskNew implements TaskNew {
    constructor(
      readonly id: string,
      readonly inputs: TaskInputs,
      private context: TaskContext,
      private eventBus: EventBus,
      private taskFactory: TaskFactoryLike
    ) {}

    getTaskType(): TaskType {
      return TaskType.WORKFLOW;
    }

    async run(inputs: Record<string, any>): Promise<Record<string, any>> {
      const { workflow } = inputs;
      const { config, inputs: workflowInputs } = workflow;

      // Create child workflow execution
      // Process workflow and execute tasks

      // Return mapped output
      const results = {};
      // Map returns from child workflow

      return results;
    }

    // Add execute method using resolveInputs
  }
  ```

## Phase 5: Workflow Config Updates [✓]

### 5.1. Update WorkflowConfig Interface [✓]

- [✓] Create new WorkflowConfig interface in shared/types.ts
  ```typescript
  export interface WorkflowConfigNew {
    id: string;
    args: Record<string, ArgumentDefinition>;
    tasks: TaskConfigNew[];
    returns: Record<string, ReturnMapping>;
  }
  ```
- [✓] Create new TaskConfig interface
  ```typescript
  export interface TaskConfigNew {
    id: string;
    type: TaskType;
    inputs: TaskInputs;
  }
  ```

### 5.2. Update Workflow Validator [✓]

- [✓] Create new workflow validation schema
  ```typescript
  export const workflowSchemaNew = z.object({
    id: z.string(),
    args: z.record(z.string(), argDefinitionSchema),
    tasks: z.array(taskSchemaNew),
    returns: z.record(z.string(), returnMappingSchema),
  });
  ```
- [✓] Implement reference validation

  ```typescript
  function validateReferences(workflow: WorkflowConfigNew): void {
    // Validate that tasks exist
    const taskIds = new Set(workflow.tasks.map((t) => t.id));

    // Validate return references
    for (const [returnName, returnMapping] of Object.entries(
      workflow.returns
    )) {
      const { scope, path } = parseReference(returnMapping.reference);
      if (scope !== "tasks") {
        throw new Error(`Return "${returnName}" must reference a task output`);
      }

      const taskId = path[0];
      if (!taskIds.has(taskId)) {
        throw new Error(
          `Return "${returnName}" references non-existent task "${taskId}"`
        );
      }
    }

    // Validate task input references
    for (const task of workflow.tasks) {
      for (const [inputName, inputValue] of Object.entries(task.inputs)) {
        if ("reference" in inputValue) {
          validateTaskInputReference(
            inputValue.reference,
            task.id,
            inputName,
            taskIds
          );
        }
      }
    }
  }
  ```

## Phase 6: Workflow Factory Updates [✓]

### 6.1. Create New Task Factory [✓]

- [✓] Implement factory method for creating tasks from new config

  ```typescript
  createTaskNew(config: TaskConfigNew, context: TaskContext): TaskNew {
    switch (config.type) {
      case TaskType.LLM:
        return new LlmTaskNew(config.id, config.inputs, context, this.aiClient);

      case TaskType.SEARCH:
        return new SearchTaskNew(config.id, config.inputs, context, this.searchClient);

      case TaskType.WORKFLOW:
        return new WorkflowTaskNew(
          config.id,
          config.inputs,
          context,
          this.eventBus,
          this
        );

      default:
        throw new Error(`Unknown task type: ${config.type}`);
    }
  }
  ```

### 6.2. Implement Execution Service Update [✓]

- [✓] Create method to execute task with execution context

  ```typescript
  async executeTaskWithContext(
    task: TaskNew,
    context: ExecutionContext
  ): Promise<Record<string, any>> {
    try {
      // Emit task started event

      // Execute the task with context
      const result = await task.execute(context);

      // Emit task completed event

      return result;
    } catch (error) {
      // Error handling
    }
  }
  ```

## Phase 7: Example Workflows and Testing [✓]

### 7.1. Create Simple Test Workflow [✓]

- [✓] Create a simple workflow using the new format
  ```json
  {
    "id": "simpleWorkflow",
    "args": {
      "query": {
        "description": "Search query to process"
      }
    },
    "tasks": [
      {
        "id": "search",
        "type": "SEARCH",
        "inputs": {
          "query": {
            "reference": "args.query"
          },
          "limit": {
            "value": 5
          }
        }
      },
      {
        "id": "summarize",
        "type": "LLM",
        "inputs": {
          "content": {
            "reference": "tasks.search.results"
          },
          "mainQuery": {
            "value": "Summarize these search results:"
          }
        }
      }
    ],
    "returns": {
      "summary": {
        "description": "Summary of the search results",
        "reference": "tasks.summarize.generatedContent"
      }
    }
  }
  ```

### 7.2. Write End-to-End Test [✓]

- [✓] Create a test that executes the workflow with the new system

  ```typescript
  it("should execute a workflow with the new reference system", async () => {
    // Setup test workflow
    const workflow = {
      /* simple workflow from above */
    };

    // Execute workflow
    const result = await executeWorkflowNew(workflow, { query: "test query" });

    // Assertions
    expect(result).toHaveProperty("summary");
    expect(typeof result.summary).toBe("string");
  });
  ```

## Phase 8: Integration and Migration

### 8.1. Create Schema Conversion Utility [✓]

- [✓] Implement function to convert old workflow schema to new
  ```typescript
  export function convertLegacyWorkflow(
    legacyWorkflow: Workflow
  ): WorkflowConfigNew {
    // Conversion implementation
  }
  ```

### 8.2. Remove Old Parameter Mappings System [Current Focus]

- [✓] Convert existing workflow JSON files to new format (just rewrite them. no need for using an automatic way to migrate such as using a script. That won't work as some of these files were just ideas of what workflows could look like.)
- [✓] Update WorkflowState to only use reference-based approach
- [✓] Ensure task execution works with the new parameter system
- [ ] Remove valueId and ParameterMapping references from the codebase

### 8.3. Update Task Base Class

- [ ] Refactor Task class to use only the new parameter system
- [ ] Update all task types to implement the new interface

### 8.4. Update GraphQL Schema [✓]

- [✓] Update GraphQL types for new workflow structure
- [✓] Update resolvers to handle new parameter format

## Phase 9: UI Updates and Documentation

### 9.1. Update Client Code for New Schema

- [ ] Update client-side workflow form components

### 9.2. Create Documentation [✓]

- [✓] Update README with new parameter system explanation
- [✓] Create examples of different parameter patterns
- [✓] Document reference syntax and validation rules

## Phase 10: Final Integration and Testing

### 10.1. End-to-End Testing [New]

- [ ] Create comprehensive test suite for the new parameter system
- [ ] Run tests on all converted workflows
- [ ] Verify loop task functionality with reference-based parameters
