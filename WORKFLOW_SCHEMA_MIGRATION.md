# Workflow Parameter System Redesign

## Overview

This document outlines the comprehensive redesign of the workflow parameter system from a value-based approach with global identifiers to a reference-based approach with explicit scoping and direct parameter references. The current implementation uses redundant parameter identification (`valueId` and `parameterName`) within a global value store, creating unnecessary complexity, potential inconsistencies, and making data flow difficult to trace.

The new design treats workflows as function definitions with clear input/output contracts, enforcing strict parameter scoping, and maintaining explicit data flow paths through direct references. This approach significantly improves clarity, maintainability, composability, and the overall developer experience.

## Current Implementation Analysis

### Value-Based Parameter System

The current workflow parameter system uses:

1. **Global Value Identifiers**: Each parameter has both a `valueId` (global identifier) and a `parameterName` (local task-specific name)

   ```typescript
   // Current parameter mapping
   interface ParameterMapping {
     valueId: string; // Global identifier in the workflow
     parameterName: string; // Local name within the task
     description: string;
     value?: any; // Optional static value
   }
   ```

2. **Global Value Store**: A central repository where all values are stored by `valueId`

   ```typescript
   // In WorkflowState class
   private valueStore = new Map<string, Value>();
   ```

3. **Indirect Parameter References**: Tasks don't reference other tasks directly but pull values from the global store

   ```typescript
   // Retrieving values (simplified)
   const value = availableValues.get(mapping.valueId);
   ```

4. **Validation Complexity**: Complex validation to ensure values are available when needed
   ```typescript
   // In Task class
   if (!value) {
     throw new Error(
       `Required value "${mapping.valueId}" not available for task ${this.id}`
     );
   }
   ```

### Issues with Current Approach

1. **Parameter Coupling**: Changes to one task's outputs can silently break downstream tasks
2. **Implicit Dependencies**: Task relationships are not immediately visible
3. **Workflow Reusability Challenges**: The global value namespace complicates reuse
4. **Debugging Difficulty**: Tracing value flow requires understanding the global store state
5. **Parameter Collisions**: No namespacing leads to potential `valueId` conflicts
6. **Validation Complexity**: Ensuring values are available at runtime is complex

## Key Changes

1. **Direct Parameter References**

   - Old: Used global `valueId`/`parameterName` pairs with a central value store

     ```json
     {
       "valueId": "user-input-text",
       "parameterName": "text",
       "description": "Text to process"
     }
     ```

   - New: Direct references via `args.paramName` and `tasks.taskId.outputName`
     ```json
     {
       "content": {
         "reference": "args.document.text"
       }
     }
     ```

2. **Clear Parameter Differentiation**

   - `args` defines workflow input parameter structure (parameter definitions)

     ```json
     "args": {
       "document": {
         "description": "Input document to process"
       }
     }
     ```

   - `inputs` provides concrete values or references to task parameters (parameter usage)

     ```json
     "inputs": {
       "mainQuery": {
         "value": "Extract and clean the main text content:"
       }
     }
     ```

   - `returns` specifies what the workflow exposes to its parent (explicit outputs)
     ```json
     "returns": {
       "enhancedDocument": {
         "description": "The final enhanced document",
         "reference": "tasks.finalAssembly.generatedContent"
       }
     }
     ```

3. **Scoped Parameter Access**

   - Parameters are explicitly scoped to their containing workflow
   - Task outputs reference specific tasks via `tasks.taskId.outputName`
   - No implicit access to parameters outside defined scope
   - References clearly show ownership:
     ```
     args.paramName          // Workflow input parameter
     tasks.taskId.outputName // Task output parameter
     ```

4. **Improved Workflow Tasks**

   - Consolidated workflow configuration and inputs in a single field
     ```json
     "workflow": {
       "value": {
         "config": { /* workflow definition */ },
         "inputs": { /* input mappings */ }
       }
     }
     ```
   - Clear separation between definition and instantiation
   - Better validation of nested workflow inputs

5. **Enhanced Output Mappings**
   - Renamed to `returns` to align with function metaphor
   - Added descriptions to return value definitions
     ```json
     "returns": {
       "enhancedText": {
         "description": "The enhanced version of the input text",
         "reference": "tasks.applyEnhancements.generatedContent"
       }
     }
     ```
   - Consistent structure with input parameters

## Technical Impact Analysis

The proposed parameter system redesign affects several key components of the workflow engine. Below is a detailed analysis of technical impacts on each affected subsystem.

### 1. Schema Definition

#### Current Implementation

The current schema uses `zod` validation with the `workflowSchema` that handles valueId/parameterName pairs:

```typescript
// From workflow_schema.ts
const parameterMappingSchema = z.object({
  valueId: valueIdSchema,
  parameterName: z.string(),
  description: z.string(),
  value: z.any(),
});

// Task Schema
const taskSchema = z.object({
  id: z.string(),
  type: z.nativeEnum(TaskType),
  inputs: z.array(parameterMappingSchema),
  outputs: z.array(parameterMappingSchema),
});
```

#### Required Changes

- New schema definitions for args, inputs, returns
- Reference string format validator
- Updated task schema with inputs instead of parameters
- New workflow schema reflecting the updated structure

```typescript
// Example new schema structures
const referenceSchema = z.object({
  reference: z
    .string()
    .regex(/^(args|tasks)\.[a-zA-Z0-9_]+(\.[a-zA-Z0-9_]+)*$/),
});

const valueSchema = z.object({
  value: z.any(),
});

const parameterValueSchema = z.union([referenceSchema, valueSchema]);

const argDefinitionSchema = z.object({
  description: z.string(),
  // Additional fields like type could be added later
});

const taskInputsSchema = z.record(z.string(), parameterValueSchema);

const workflowReturnSchema = z.record(
  z.string(),
  z.object({
    description: z.string(),
    reference: z.string(),
  })
);
```

### 2. Task Base Class

#### Current Implementation

The task base class currently receives parameter mappings and looks up values from a global store:

```typescript
// From task.ts
async execute(availableValues: Map<string, Value>): Promise<Value[]> {
  const taskInputs = {} as Record<string, Value>;

  for (const mapping of this.inputParameterMappings) {
    if ("value" in mapping && mapping.value !== undefined) {
      taskInputs[mapping.parameterName] = {
        metadata: {
          id: mapping.valueId,
          description: mapping.description,
        },
        value: mapping.value,
      };
    } else {
      // Dynamic value needs runtime validation
      const value = availableValues.get(mapping.valueId);
      if (!value) {
        const error = new Error(
          `Required value "${mapping.valueId}" not available for task ${this.id}`
        );
        throw error;
      }
      this.validator.validateSingleInput(mapping.parameterName, value);
      taskInputs[mapping.parameterName] = value;
    }
  }

  // Execute task and return outputs
  // ...
}
```

#### Required Changes

- Modify the Task constructor to accept inputs instead of inputParameterMappings
- Replace value lookup with reference resolution
- Update execute() method to resolve references via traversal
- Modify validation to work with the new parameter structure

```typescript
// New approach (conceptual)
async execute(context: ExecutionContext): Promise<Record<string, any>> {
  const taskInputs = {} as Record<string, any>;

  // Process each input
  for (const [paramName, paramValue] of Object.entries(this.inputs)) {
    if ("value" in paramValue) {
      // Static value
      taskInputs[paramName] = paramValue.value;
    } else if ("reference" in paramValue) {
      // Reference to resolve
      const resolvedValue = context.resolveReference(paramValue.reference);
      if (resolvedValue === undefined) {
        throw new Error(`Reference "${paramValue.reference}" could not be resolved for task ${this.id}`);
      }
      taskInputs[paramName] = resolvedValue;
    }
  }

  // Execute task with resolved inputs
  const result = await this.run(taskInputs);
  return result;
}
```

### 3. Workflow State Management

#### Current Implementation

The current WorkflowState class maintains a global value store and tracks task readiness:

```typescript
// From workflow_state.ts (simplified)
export class WorkflowState {
  private valueStore = new Map<string, Value>();
  private readyTasks = new Set<string>();
  private runningTasks = new Set<string>();
  private completedTasks = new Set<string>();
  private failedTasks = new Set<string>();

  // Methods to update state and track values
  setInputs(inputs: Value[]): void {
    for (const input of inputs) {
      this.valueStore.set(input.metadata.id, input);
    }
  }

  completeTask(taskId: string, outputs: Value[]): void {
    this.runningTasks.delete(taskId);
    this.completedTasks.add(taskId);

    // Store outputs in global value store
    for (const output of outputs) {
      this.valueStore.set(output.metadata.id, output);
    }

    // Update dependencies
    this.updateDependencies();
  }

  // Other methods...
}
```

#### Required Changes

- Replace global value store with a hierarchical state structure
- Implement reference resolution that traverses the workflow structure
- Update task dependency tracking to use reference-based dependencies
- Modify task readiness detection to use the new dependency model

```typescript
// New approach (conceptual)
export class WorkflowState {
  private workflowArgs: Record<string, any>;
  private taskOutputs: Map<string, Record<string, any>> = new Map();
  // Task status tracking remains similar

  resolveReference(reference: string): any {
    // Parse the reference (e.g., "args.document.text" or "tasks.extractText.generatedContent")
    const [scope, ...parts] = reference.split(".");

    if (scope === "args") {
      return this.resolveFromObject(this.workflowArgs, parts);
    } else if (scope === "tasks") {
      const [taskId, ...outputParts] = parts;
      const taskOutput = this.taskOutputs.get(taskId);
      if (!taskOutput) return undefined;
      return this.resolveFromObject(taskOutput, outputParts);
    }

    return undefined;
  }

  private resolveFromObject(obj: any, parts: string[]): any {
    return parts.reduce(
      (result, part) =>
        result && typeof result === "object" ? result[part] : undefined,
      obj
    );
  }

  // Other modified methods...
}
```

### 4. Task-Specific Implementations

#### LLM Task

The LLM task needs updates to handle the new input format and produce standardized outputs.

#### Workflow Task

The workflow task requires the most significant changes:

- Accept consolidated workflow parameter
- Parse config and inputs from the workflow parameter
- Handle nested reference resolution
- Map outputs according to returns definitions

#### Search and Other Tasks

Each task type requires similar updates to handle the new parameter structure.

### 5. Execution Service

The execution service orchestrates workflow execution and needs updates to:

- Resolve references during task preparation
- Pass the workflow context to tasks for reference resolution
- Handle the new return value format
- Track task outputs in the hierarchical structure

## Comprehensive Implementation Plan

This detailed implementation plan breaks down the migration to the new parameter system into discrete, manageable phases with specific steps and code modifications required for each component.

### Phase 1: Core Schema and Type Definitions

#### 1.1. Define New Type System (packages/shared/types.ts)

- [ ] Create interface for reference strings
  ```typescript
  export interface ParameterReference {
    reference: string;
  }
  ```
- [ ] Create interface for value literals
  ```typescript
  export interface ParameterValue {
    value: any;
  }
  ```
- [ ] Create union type for parameter inputs
  ```typescript
  export type ParameterInput = ParameterReference | ParameterValue;
  ```
- [ ] Define argument definition interface
  ```typescript
  export interface ArgumentDefinition {
    description: string;
    // Additional fields can be added later (e.g., type, required)
  }
  ```
- [ ] Define task input interface
  ```typescript
  export interface TaskInputs {
    [parameterName: string]: ParameterInput;
  }
  ```
- [ ] Define return value mapping
  ```typescript
  export interface ReturnMapping {
    description: string;
    reference: string;
  }
  ```
- [ ] Update WorkflowConfig interface
  ```typescript
  export interface WorkflowConfig {
    id: string;
    args: Record<string, ArgumentDefinition>;
    tasks: TaskConfig[];
    returns: Record<string, ReturnMapping>;
  }
  ```
- [ ] Update TaskConfig interface
  ```typescript
  export interface TaskConfig {
    id: string;
    type: TaskType;
    inputs: TaskInputs;
  }
  ```
- [ ] Create special WorkflowTaskConfig type
  ```typescript
  export interface WorkflowTaskConfig extends TaskConfig {
    type: TaskType.WORKFLOW;
    inputs: {
      workflow: {
        value: {
          config: WorkflowConfig;
          inputs: Record<string, ParameterInput>;
        };
      };
    };
  }
  ```

#### 1.2. Create Reference Parser/Resolver (packages/server/src/utils/reference_resolver.ts)

- [ ] Implement reference string parsing
  ```typescript
  export function parseReference(reference: string): {
    scope: string;
    path: string[];
  } {
    const [scope, ...pathParts] = reference.split(".");
    return { scope, path: pathParts };
  }
  ```
- [ ] Implement reference resolution for workflows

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

  function resolvePath(obj: any, path: string[]): any {
    return path.reduce(
      (current, part) =>
        current && typeof current === "object" ? current[part] : undefined,
      obj
    );
  }
  ```

- [ ] Create execution context interface
  ```typescript
  export interface ExecutionContext {
    args: Record<string, any>;
    taskOutputs: Map<string, Record<string, any>>;
  }
  ```
- [ ] Add helper methods for validation
  ```typescript
  export function validateReference(reference: string): boolean {
    // Validate reference format (args.x or tasks.x.y)
    return /^(args|tasks)\.[a-zA-Z0-9_]+(\.[a-zA-Z0-9_]+)*$/.test(reference);
  }
  ```

#### 1.3. Update Validation Schema (packages/server/src/workflows/validation/workflow_schema.ts)

- [ ] Create schema for references
  ```typescript
  export const referenceSchema = z.object({
    reference: z
      .string()
      .regex(/^(args|tasks)\.[a-zA-Z0-9_]+(\.[a-zA-Z0-9_]+)*$/),
  });
  ```
- [ ] Create schema for parameter values
  ```typescript
  export const parameterValueSchema = z.object({
    value: z.any(),
  });
  ```
- [ ] Create schema for parameter inputs
  ```typescript
  export const parameterInputSchema = z.union([
    referenceSchema,
    parameterValueSchema,
  ]);
  ```
- [ ] Create schema for argument definitions
  ```typescript
  export const argDefinitionSchema = z.object({
    description: z.string(),
    // Add more fields as needed
  });
  ```
- [ ] Create schema for task inputs
  ```typescript
  export const taskInputsSchema = z.record(z.string(), parameterInputSchema);
  ```
- [ ] Create schema for return mappings
  ```typescript
  export const returnMappingSchema = z.object({
    description: z.string(),
    reference: z
      .string()
      .regex(/^tasks\.[a-zA-Z0-9_]+\.[a-zA-Z0-9_]+(\.[a-zA-Z0-9_]+)*$/),
  });
  ```
- [ ] Update workflow schema
  ```typescript
  export const workflowSchema = z.object({
    id: z.string(),
    args: z.record(z.string(), argDefinitionSchema),
    tasks: z.array(taskSchema),
    returns: z.record(z.string(), returnMappingSchema),
  });
  ```
- [ ] Update task schema
  ```typescript
  export const taskSchema = z.object({
    id: z.string(),
    type: z.nativeEnum(TaskType),
    inputs: taskInputsSchema,
  });
  ```
- [ ] Create special schema for workflow tasks
  ```typescript
  export const workflowTaskSchema = z.object({
    id: z.string(),
    type: z.literal(TaskType.WORKFLOW),
    inputs: z.object({
      workflow: z.object({
        value: z.object({
          config: workflowSchema,
          inputs: z.record(z.string(), parameterInputSchema),
        }),
      }),
    }),
  });
  ```

### Phase 2: Workflow Engine Core Updates

#### 2.1. Update Task Base Class (packages/server/src/tasks/task.ts)

- [ ] Modify Task constructor to accept inputs instead of mappings
  ```typescript
  constructor(
    readonly id: string,
    readonly inputs: TaskInputs,
    context: TaskContext
  ) {
    this.validator = new TaskValidator(this.getTaskType(), this.id);
    this.context = context;
  }
  ```
- [ ] Update the execute method to use reference resolution

  ```typescript
  async execute(context: ExecutionContext): Promise<Record<string, any>> {
    // Build input object based on parameter references/values
    const taskInputs = {} as Record<string, any>;

    // Process each input
    for (const [paramName, paramInput] of Object.entries(this.inputs)) {
      if ("value" in paramInput) {
        // Static value
        taskInputs[paramName] = paramInput.value;
      } else if ("reference" in paramInput) {
        // Reference to resolve
        const resolvedValue = resolveReference(paramInput.reference, context);
        if (resolvedValue === undefined) {
          throw new Error(`Reference "${paramInput.reference}" could not be resolved for task ${this.id}`);
        }
        this.validator.validateSingleInput(paramName, resolvedValue);
        taskInputs[paramName] = resolvedValue;
      }
    }

    // Execute task and validate outputs
    let result;
    try {
      result = await this.run(taskInputs);
      this.validator.validateOutput(result);
    } catch (error) {
      throw new Error(
        `Task execution failed for ${String(this.getTaskType())} task ${this.id}: ${error instanceof Error ? error.message : String(error)}`
      );
    }

    return result;
  }
  ```

- [ ] Update other supporting methods as needed

#### 2.2. Create New WorkflowState Class (packages/server/src/workflows/workflow_state.ts)

- [ ] Replace value store with reference-based state

  ```typescript
  export class WorkflowState {
    readonly workflowId: string;
    readonly args: Record<string, any>;
    readonly tasks: Task<any, any>[];

    // Task tracking sets
    readonly pendingTasks = new Map<string, Task<any, any>>();
    readonly readyTasks = new Set<string>();
    readonly runningTasks = new Set<string>();
    readonly completedTasks = new Set<string>();
    readonly failedTasks = new Set<string>();

    // Task outputs storage
    readonly taskOutputs = new Map<string, Record<string, any>>();

    // Task dependencies storage
    private taskDependencies = new Map<string, Set<string>>();

    constructor(
      workflowConfig: WorkflowConfig,
      tasks: Task<any, any>[],
      workflowRunId: string
    ) {
      this.workflowId = workflowRunId;
      this.args = {};
      this.tasks = tasks;

      // Initialize pendingTasks map
      for (const task of tasks) {
        this.pendingTasks.set(task.context.taskRunId, task);
      }
    }

    // Methods to get/set values and manage task state
    // ...
  }
  ```

- [ ] Implement reference resolution within the workflow state
  ```typescript
  getExecutionContext(): ExecutionContext {
    return {
      args: this.args,
      taskOutputs: this.taskOutputs
    };
  }
  ```
- [ ] Update dependency tracking to use references

  ```typescript
  setupTaskDependencies(): void {
    for (const task of this.tasks) {
      const dependencies = this.extractDependenciesFromInputs(task.inputs);
      this.taskDependencies.set(task.context.taskRunId, dependencies);
    }

    // Check for ready tasks (those with no unsatisfied dependencies)
    this.updateReadyTasks();
  }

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

- [ ] Update task state management

  ```typescript
  completeTask(taskId: string, outputs: Record<string, any>): void {
    this.runningTasks.delete(taskId);
    this.completedTasks.add(taskId);

    // Store task outputs
    this.taskOutputs.set(taskId, outputs);

    // Update ready tasks based on completed dependencies
    this.updateReadyTasks();
  }
  ```

#### 2.3. Update Task Validator (packages/server/src/workflows/validation/task_validator.ts)

- [ ] Modify validation to work with new parameter structure
  ```typescript
  validateSingleInput(paramName: string, value: any): void {
    // Parameter validation logic
    // ...
  }
  ```
- [ ] Add reference validation
  ```typescript
  validateReference(reference: string): void {
    if (!validateReference(reference)) {
      throw new Error(`Invalid reference format: ${reference}`);
    }
  }
  ```

### Phase 3: Task Type Implementation Updates

#### 3.1. Update LLM Task (packages/server/src/tasks/llm/llm_task.ts)

- [ ] Update constructor to use new input format
  ```typescript
  constructor(
    id: string,
    inputs: TaskInputs,
    context: TaskContext,
    model: AiModelType = AiModelType.GEMINI_2_FLASH_THINKING
  ) {
    super(id, inputs, context);
    this.aiClient = createAiClient(model);
  }
  ```
- [ ] Update run method for new parameter structure

  ```typescript
  async run(inputs: Record<string, any>): Promise<Record<string, any>> {
    const prompt: LlmMessage = {
      role: "system",
      content: createPromptText(
        inputs.mainQuery,
        inputs,
        this.getTaskType()
      ),
    };

    const response = await this.aiClient.getCompletion(prompt);
    const json = this.parseLlmOutput(response);

    // Expected output parameters for LLM tasks
    return {
      generatedContent: json.generatedContent,
      metadata: json.metadata
    };
  }
  ```

#### 3.2. Update Workflow Task (packages/server/src/tasks/workflow/workflow_task.ts)

- [ ] Update constructor for new input format
  ```typescript
  constructor(
    id: string,
    inputs: TaskInputs,
    context: TaskContext,
    private readonly eventBus: EventBus,
    private readonly taskFactory: TaskFactoryLike,
    private readonly workflowValidator: WorkflowValidator = new WorkflowValidator()
  ) {
    super(id, inputs, context);
  }
  ```
- [ ] Modify run method to handle consolidated workflow parameter

  ```typescript
  async run(inputs: Record<string, any>): Promise<Record<string, any>> {
    // Extract workflow configuration and inputs
    const { workflow } = inputs;
    const { config, inputs: workflowInputs } = workflow;

    // Validate workflow
    this.workflowValidator.validateWorkflow(config);

    // Create tasks from config
    const tasks = createTasksFromConfig(
      this.taskFactory,
      config.tasks,
      this.context.taskRunId,
      this.context.rootTaskRunId
    );

    // Initialize workflow state with proper inputs
    const workflowState = new WorkflowState(
      config,
      tasks,
      this.context.taskRunId
    );

    // Set workflow inputs
    workflowState.setArgs(workflowInputs);

    // Setup task dependencies and execute workflow
    // ...

    // Get outputs mapped according to returns configuration
    const results: Record<string, any> = {};
    for (const [returnName, returnMapping] of Object.entries(config.returns)) {
      const returnValue = resolveReference(returnMapping.reference, workflowState.getExecutionContext());
      results[returnName] = returnValue;
    }

    return results;
  }
  ```

#### 3.3. Update Search Task and Other Task Types

- [ ] Apply similar modifications to all other task implementations
- [ ] Ensure consistent parameter handling across all task types

### Phase 4: Execution Service Updates

#### 4.1. Update Execution Service (packages/server/src/services/execution_service.ts)

- [ ] Modify executeTask method to use new parameter system

  ```typescript
  public async executeTask(
    task: Task<any, any>,
    workflowState: WorkflowState
  ): Promise<void> {
    try {
      // Mark task as running
      workflowState.markTaskAsRunning(task.context.taskRunId);

      // Emit task started event
      await this.eventBus.emit(
        EventFactory.createTaskStartedEvent({
          taskId: task.id,
          taskRunId: task.context.taskRunId,
          parentTaskRunId: task.context.parentTaskRunId,
          rootTaskRunId: task.context.rootTaskRunId,
          taskType: task.getTaskType(),
        })
      );

      // Execute the task with execution context
      const result = await task.execute(workflowState.getExecutionContext());

      // Update the workflow state with the task results
      workflowState.completeTask(task.context.taskRunId, result);

      // Emit task completed event
      await this.eventBus.emit(
        EventFactory.createTaskCompletedEvent({
          taskRunId: task.context.taskRunId,
          parentTaskRunId: task.context.parentTaskRunId,
          taskType: task.getTaskType(),
          outputs: result,
        })
      );

      // Find and emit events for newly ready tasks
      this.findAndEmitReadyTasks(workflowState);
    } catch (error) {
      // Error handling
      // ...
    }
  }
  ```

- [ ] Update executeWorkflow method

  ```typescript
  async executeWorkflow(id: string, inputs: any = {}): Promise<string> {
    try {
      // Read the workflow from database
      const entry = await db.getWorkflow(id);
      if (!entry) {
        throw new Error(`Workflow with id ${id} not found`);
      }

      const workflow = JSON.parse(entry.workflow);
      const workflowRunId = crypto.randomUUID();

      // Create task context for the root workflow
      const taskContext: TaskContext = {
        rootTaskRunId: workflowRunId,
        taskRunId: workflowRunId,
        parentTaskRunId: undefined,
      };

      // Create inputs for root workflow
      const workflowInputs: TaskInputs = {
        workflow: {
          value: {
            config: workflow,
            inputs: inputs
          }
        }
      };

      // Create root workflow task
      const rootWorkflowTask = new WorkflowTask(
        id,
        workflowInputs,
        taskContext,
        this.eventBus,
        this.taskFactory,
        this.workflowValidator
      );

      // Execute the workflow task
      this.executeRootWorkflowTask(rootWorkflowTask, workflowRunId);

      return workflowRunId;
    } catch (error) {
      return this.handleExecutionError(error);
    }
  }
  ```

#### 4.2. Update Task Run Persistence Service (packages/server/src/services/task_run_persistence_service.ts)

- [ ] Modify event handlers to work with new task output format

  ```typescript
  private async handleTaskCompleted(event: TaskCompletedEvent): Promise<void> {
    try {
      const taskRun = await db.getTaskRun(event.taskRunId);
      if (!taskRun) {
        console.warn(`Task run not found for task ${event.taskRunId}`);
        return;
      }

      // Update the task run
      taskRun.status = TaskStatus.COMPLETED;
      taskRun.completedAt = event.timestamp;
      taskRun.output = event.outputs;

      // Update the task run in the database
      await db.updateTaskRun(taskRun.id, taskRun);

      // Other logic...
    } catch (error) {
      console.error(`Error handling task completed event: ${error}`);
    }
  }
  ```

### Phase 5: Factory and Creation Layer Updates

#### 5.1. Update Task Factory (packages/server/src/workflows/workflow_factory.ts)

- [ ] Modify task creation to use new parameter format

  ```typescript
  createTask(config: TaskConfig, context: TaskContext): Task<any, any> {
    switch (config.type) {
      case TaskType.LLM:
        return new LlmTask(config.id, config.inputs, context);

      case TaskType.WORKFLOW:
        const workflowConfig = config as WorkflowTaskConfig;
        return new WorkflowTask(
          config.id,
          workflowConfig.inputs,
          context,
          this.eventBus,
          this,
          this.workflowValidator
        );

      case TaskType.SEARCH:
        return new SearchTask(config.id, config.inputs, context);

      // Other task types...

      default:
        throw new Error(`Unknown task type: ${config.type}`);
    }
  }
  ```

#### 5.2. Update API Layer (packages/server/src/graphql/resolvers.ts)

- [ ] Update input/output mappings for GraphQL resolvers
- [ ] Ensure workflow creation and execution use the new format

### Phase 6: Testing and Validation

#### 6.1. Create Unit Tests

- [ ] Test reference resolution with different scenarios
- [ ] Test task dependency detection
- [ ] Test workflow execution with the new parameter system
- [ ] Test nested workflows and parameter scoping

#### 6.2. Integration Tests

- [ ] Test end-to-end workflow execution
- [ ] Test complex workflow patterns
- [ ] Test error handling and recovery

#### 6.3. Edge Case Testing

- [ ] Invalid references
- [ ] Circular dependencies
- [ ] Missing parameters
- [ ] Nested workflow parameter access

## Example Schema

```json
{
  "id": "documentProcessingWorkflow",
  "args": {
    "document": {
      "description": "Input document to process"
    },
    "enhancementConfig": {
      "description": "Configuration for text enhancement"
    }
  },
  "tasks": [
    {
      "id": "extractText",
      "type": "LLM",
      "inputs": {
        "mainQuery": {
          "value": "Extract and clean the main text content:"
        },
        "content": {
          "reference": "args.document.text"
        }
      }
    },
    {
      "id": "textEnhancement",
      "type": "WORKFLOW",
      "inputs": {
        "workflow": {
          "value": {
            "config": {
              "args": {
                "text": {
                  "description": "Text to enhance"
                },
                "style": {
                  "description": "Writing style to apply"
                },
                "tone": {
                  "description": "Desired tone"
                },
                "targetLength": {
                  "description": "Target length in words"
                }
              },
              "tasks": [
                {
                  "id": "analyzeText",
                  "type": "LLM",
                  "inputs": {
                    "mainQuery": {
                      "value": "Analyze the text and provide enhancement suggestions:"
                    },
                    "content": {
                      "reference": "args.text"
                    },
                    "style": {
                      "reference": "args.style"
                    },
                    "tone": {
                      "reference": "args.tone"
                    }
                  }
                },
                {
                  "id": "applyEnhancements",
                  "type": "LLM",
                  "inputs": {
                    "mainQuery": {
                      "value": "Apply the suggested enhancements to the text:"
                    },
                    "originalText": {
                      "reference": "args.text"
                    },
                    "analysis": {
                      "reference": "tasks.analyzeText.generatedContent"
                    },
                    "targetLength": {
                      "reference": "args.targetLength"
                    }
                  }
                }
              ],
              "returns": {
                "enhancedText": {
                  "description": "The enhanced version of the input text",
                  "reference": "tasks.applyEnhancements.generatedContent"
                },
                "enhancementMetadata": {
                  "description": "Metadata about the enhancements applied",
                  "reference": "tasks.applyEnhancements.metadata"
                }
              }
            },
            "inputs": {
              "text": {
                "reference": "tasks.extractText.generatedContent"
              },
              "style": {
                "reference": "args.enhancementConfig.style"
              },
              "tone": {
                "reference": "args.enhancementConfig.tone"
              },
              "targetLength": {
                "reference": "args.enhancementConfig.targetLength"
              }
            }
          }
        }
      }
    },
    {
      "id": "finalAssembly",
      "type": "LLM",
      "inputs": {
        "mainQuery": {
          "value": "Assemble the final document with all components:"
        },
        "originalMetadata": {
          "reference": "args.document.metadata"
        },
        "enhancedText": {
          "reference": "tasks.textEnhancement.enhancedText"
        },
        "enhancementDetails": {
          "reference": "tasks.textEnhancement.enhancementMetadata"
        }
      }
    }
  ],
  "returns": {
    "enhancedDocument": {
      "description": "The final enhanced document with all metadata",
      "reference": "tasks.finalAssembly.generatedContent"
    }
  }
}
```

## Benefits

### 1. Improved Clarity and Readability

- **Explicit Data Flow**: Direct references clearly show where data comes from and where it goes
- **Self-Documenting**: Parameter paths are immediately understandable without additional context
- **Reduced Cognitive Load**: No need to mentally track the global value store state
- **Visual Tracing**: Easy to visualize the workflow as a directed graph of data flow

### 2. Enhanced Maintainability

- **Modular Design**: Each workflow is self-contained with clear inputs and outputs
- **Safer Refactoring**: Changes to task outputs are immediately visible in references
- **Easier Debugging**: Reference errors point directly to specific tasks/parameters
- **Isolated Workflows**: Changes in one workflow won't silently affect others
- **Validation at Definition Time**: Many issues can be caught before execution

### 3. Better Composability

- **True Reusability**: Workflows can be composed without value ID conflicts
- **Clear Contracts**: Explicit parameter interfaces make workflows truly reusable components
- **Proper Encapsulation**: Internal task structure hidden behind parameter interface
- **Hierarchical Composition**: Deeply nested workflows maintain proper scoping
- **Function-like Model**: Familiar programming paradigm for developers

### 4. Stronger Type Safety

- **Parameter Validation**: References can be validated against known outputs
- **Schema Validation**: Clear schema for parameters and references
- **Early Error Detection**: Many errors caught at workflow definition time
- **Output Contract Enforcement**: Task types have defined output formats

### 5. Developer Experience Improvements

- **Simplified Mental Model**: Aligns with common programming concepts (functions, arguments, returns)
- **Interactive Development**: References can be validated in tooling
- **Better Tooling Support**: Clear structure enables better IDE integration
- **Error Messages**: More precise error reporting for parameter issues
- **Learning Curve**: More intuitive for new developers

### 6. Performance Benefits

- **Reduced Complexity**: Simpler reference resolution vs. global store management
- **Targeted Caching**: Reference paths can be cached for faster resolution
- **Better Memory Usage**: No need to store all values in a single global store
- **Selective Computation**: Dependencies clearly show which tasks need to run

## Challenges and Considerations

### 1. Implementation Complexity

#### Reference Resolution

- **Challenge**: Implementing robust reference path resolution that handles deeply nested properties
- **Mitigation**: Create a well-tested utility function with clear edge case handling
- **Code Impact**:
  ```typescript
  function resolveNestedReference(obj: any, path: string[]): any {
    let current = obj;
    for (const part of path) {
      if (
        current === null ||
        current === undefined ||
        typeof current !== "object"
      ) {
        return undefined;
      }
      current = current[part];
    }
    return current;
  }
  ```

#### Context Management

- **Challenge**: Managing execution context as workflows become deeply nested
- **Mitigation**: Create a context hierarchy that mirrors workflow nesting
- **Code Impact**: Passing parent context to child workflows and merging results

### 2. Migration Considerations

#### Schema Changes

- **Challenge**: Significant changes to the core workflow schema
- **Mitigation**: Create a clear validation system for the new format
- **Code Impact**: Complete rewrite of validation logic with better error reporting

#### Learning Curve

- **Challenge**: New parameter system requires developers to learn new patterns
- **Mitigation**: Clear documentation, examples, and tooling support
- **Code Impact**: Create helper functions and utilities to simplify common tasks

### 3. Runtime Behavior

#### Undefined References

- **Challenge**: Handling undefined or null values in reference paths
- **Mitigation**: Clear error messages that pinpoint the exact reference issue
- **Code Impact**:
  ```typescript
  if (resolvedValue === undefined) {
    throw new Error(
      `Reference "${reference}" could not be resolved. ` +
        `Check that task "${taskId}" has produced the expected output.`
    );
  }
  ```

#### Circular Dependencies

- **Challenge**: Detecting and preventing circular references between tasks
- **Mitigation**: Static analysis of reference graph before execution
- **Code Impact**: Build dependency graph and check for cycles

#### Error Propagation

- **Challenge**: Providing meaningful errors when reference resolution fails
- **Mitigation**: Enhanced error context with reference path information
- **Code Impact**: Wrap errors with context about the reference that failed

### 4. Edge Cases

#### Deeply Nested Properties

- **Challenge**: Accessing deeply nested properties through references
- **Mitigation**: Support dot notation for arbitrary nesting depth
- **Code Impact**: Robust path traversal with proper undefined checks

#### Non-existent Tasks

- **Challenge**: References to tasks that don't exist in the workflow
- **Mitigation**: Validate all task references at workflow definition time
- **Code Impact**: Add validation step that checks all task IDs are valid

#### Type Mismatches

- **Challenge**: References returning incompatible types for task parameters
- **Mitigation**: Optional runtime type checking for critical values
- **Code Impact**: Add type assertions where needed:
  ```typescript
  if (typeof resolvedValue !== "string") {
    throw new Error(
      `Expected string for parameter "${paramName}" but got ${typeof resolvedValue}`
    );
  }
  ```

### 5. Future Extensibility

#### Type System Integration

- **Challenge**: Adding a formal type system for parameters in the future
- **Mitigation**: Design the reference system to accommodate type information
- **Code Impact**: Leave extension points in the schema for type annotations

#### Dynamic Parameters

- **Challenge**: Supporting dynamic parameter counts or structures
- **Mitigation**: Design flexible resolution logic that can handle varying shapes
- **Code Impact**: Ensure references can target varying structure depths

#### Custom Reference Resolvers

- **Challenge**: Supporting custom reference resolution logic for special cases
- **Mitigation**: Design pluggable resolver system
- **Code Impact**: Create resolution strategy interface

## Next Steps

After implementing the core reference system, the following enhancements could be considered:

1. Add a visual workflow editor that shows data flow between tasks
2. Implement a type system for parameter validation
3. Create debugging tools that visualize reference resolution
4. Add performance optimizations for reference caching
5. Support computed references and transformations
