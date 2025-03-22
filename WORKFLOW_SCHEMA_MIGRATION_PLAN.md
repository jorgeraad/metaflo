# Workflow Schema Migration Implementation Plan

## Overview

This document outlines an in-depth implementation plan for migrating the workflow parameter system from a value-based approach with global identifiers to a reference-based approach with explicit scoping and direct parameter references. The plan focuses on incremental, non-breaking changes with constant testability.

## Current System Analysis

The current implementation uses a global value store with indirect parameter references:

```typescript
// Value identification through global IDs
interface ParameterMapping {
  valueId: string;      // Global identifier
  parameterName: string; // Local task parameter name
  description: string;
  value?: any;          // Optional static value
}

// Global value store in WorkflowState
private valueStore = new Map<string, Value>();

// Task execution requires looking up values
async execute(availableValues: Map<string, Value>): Promise<Value[]> {
  for (const mapping of this.inputParameterMappings) {
    const value = availableValues.get(mapping.valueId);
    // Use value...
  }
}
```

### Key Problems

1. **Implicit Dependencies**: Task relationships are hidden in shared valueIds
2. **Workflow Composition Challenges**: No clear scoping between parent/child workflows
3. **Debugging Difficulty**: Flow of data is obscured by the global value store
4. **Fragile Parameter Coupling**: Changes to one task can silently break others

## New System Design

The new system will use direct references through a dot-notation syntax:

```typescript
// Direct reference to parameters
interface ParameterReference {
  reference: string;  // e.g., "args.document" or "tasks.extractText.generatedContent"
}

// Static value definition
interface ParameterValue {
  value: any;
}

// Task inputs with named parameters
interface TaskInputs {
  [parameterName: string]: ParameterReference | ParameterValue;
}

// Explicit workflow structure
interface WorkflowConfig {
  id: string;
  args: Record<string, ArgumentDefinition>;  // Input parameters
  tasks: TaskConfig[];                       // Task definitions
  returns: Record<string, ReturnMapping>;    // Output mappings
}
```

## Implementation Strategy: Parallel Development Path

Rather than directly modifying existing code, we'll implement the new system alongside the current one, allowing for thorough testing before switching over. This approach:

1. Minimizes risk by keeping the existing system functional
2. Allows for incremental testing of new components
3. Provides a clean break from legacy patterns

## Implementation Phases

### Phase 1: Core Type System (Estimated: 1 week)

#### 1.1. New Parameter Types

```typescript
// In shared/types.ts
export interface ParameterReference {
  reference: string;
}

export interface ParameterValue {
  value: any;
}

export type ParameterInput = ParameterReference | ParameterValue;

export interface ArgumentDefinition {
  description: string;
}

export interface TaskInputs {
  [parameterName: string]: ParameterInput;
}

export interface ReturnMapping {
  description: string;
  reference: string;
}
```

#### 1.2. Core Reference Infrastructure

Create `src/utils/reference_resolver.ts` with utilities for handling references:

```typescript
export function parseReference(reference: string): {
  scope: string;
  path: string[];
} {
  const [scope, ...pathParts] = reference.split(".");
  return { scope, path: pathParts };
}

function resolvePath(obj: any, path: string[]): any {
  return path.reduce(
    (current, part) => current && typeof current === "object" ? current[part] : undefined,
    obj
  );
}

export function validateReference(reference: string): boolean {
  return /^(args|tasks)\.[a-zA-Z0-9_]+(\.[a-zA-Z0-9_]+)*$/.test(reference);
}
```

#### 1.3. Execution Context Interface

```typescript
export interface ExecutionContext {
  args: Record<string, any>;
  taskOutputs: Map<string, Record<string, any>>;
}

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

#### 1.4. Reference Validation Schema

```typescript
// In validation/workflow_schema.ts
export const referenceSchema = z.object({
  reference: z
    .string()
    .regex(/^(args|tasks)\.[a-zA-Z0-9_]+(\.[a-zA-Z0-9_]+)*$/),
});

export const parameterValueSchema = z.object({
  value: z.any(),
});

export const parameterInputSchema = z.union([
  referenceSchema,
  parameterValueSchema,
]);

export const argDefinitionSchema = z.object({
  description: z.string(),
});

export const taskInputsSchema = z.record(z.string(), parameterInputSchema);

export const returnMappingSchema = z.object({
  description: z.string(),
  reference: z
    .string()
    .regex(/^tasks\.[a-zA-Z0-9_]+\.[a-zA-Z0-9_]+(\.[a-zA-Z0-9_]+)*$/),
});
```

**Testing Focus:**
- Unit tests for reference parsing and resolution
- Edge case tests (invalid references, deeply nested paths)
- Validation schema tests for parameter formats

### Phase 2: New Workflow State Implementation (Estimated: 1 week)

#### 2.1. Create New WorkflowState Class

Create a new implementation without modifying the existing one:

```typescript
// In workflow_state_new.ts
export class WorkflowStateNew {
  private workflowArgs: Record<string, any> = {};
  private taskOutputs: Map<string, Record<string, any>> = new Map();
  
  // Task tracking collections
  private pendingTasks = new Map<string, TaskNew<any, any>>();
  private taskDependencies = new Map<string, Set<string>>();
  private readyTasks = new Set<string>();
  private runningTasks = new Set<string>();
  private completedTasks = new Set<string>();
  private failedTasks = new Set<string>();
  
  constructor(
    readonly config: WorkflowConfigNew,
    tasks: TaskNew<any, any>[],
    public readonly workflowRunId: string
  ) {
    // Initialize task maps and analyze dependencies
    for (const task of tasks) {
      this.pendingTasks.set(task.id, task);
    }
  }

  getExecutionContext(): ExecutionContext {
    return {
      args: this.workflowArgs,
      taskOutputs: this.taskOutputs
    };
  }
  
  resolveReference(reference: string): any {
    return resolveReference(reference, this.getExecutionContext());
  }
  
  // Add task state management methods
}
```

#### 2.2. Dependency Analysis Based on References

```typescript
setupTaskDependencies(): void {
  // Clear existing dependency information
  this.taskDependencies.clear();
  this.readyTasks.clear();
  
  // Analyze each task's input references to build dependency graph
  for (const [taskId, task] of this.pendingTasks.entries()) {
    const dependencies = new Set<string>();
    
    // Extract task dependencies from references
    for (const [paramName, paramInput] of Object.entries(task.inputs)) {
      if ("reference" in paramInput) {
        const { scope, path } = parseReference(paramInput.reference);
        if (scope === 'tasks') {
          dependencies.add(path[0]); // First part after 'tasks.' is the task ID
        }
      }
    }
    
    this.taskDependencies.set(taskId, dependencies);
  }
  
  // Find initially ready tasks (those with only args dependencies)
  this.updateReadyTasks();
}

private updateReadyTasks(): void {
  for (const [taskId, task] of this.pendingTasks.entries()) {
    if (!this.runningTasks.has(taskId) && this.isTaskReady(taskId)) {
      this.readyTasks.add(taskId);
    }
  }
}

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

#### 2.3. Task Execution State Management

```typescript
completeTask(taskId: string, outputs: Record<string, any>): void {
  if (!this.runningTasks.has(taskId)) {
    throw new Error(`Task ${taskId} is not running`);
  }
  
  // Store task outputs for reference resolution
  this.taskOutputs.set(taskId, outputs);
  
  // Update task state
  this.completedTasks.add(taskId);
  this.runningTasks.delete(taskId);
  this.pendingTasks.delete(taskId);
  
  // Update ready tasks based on completed dependencies
  this.updateReadyTasks();
}

findReadyTasks(): TaskNew<any, any>[] {
  const readyTasks: TaskNew<any, any>[] = [];
  
  for (const taskId of this.readyTasks) {
    const task = this.pendingTasks.get(taskId);
    if (task) {
      readyTasks.push(task);
      this.readyTasks.delete(taskId);
    }
  }
  
  return readyTasks;
}
```

**Testing Focus:**
- Dependency extraction from references
- Task readiness determination
- Reference resolution through the execution context
- Task completion and state tracking

### Phase 3: New Task Interface (Estimated: 1 week)

#### 3.1. Define TaskNew Interface

```typescript
// In task_new.ts
export interface TaskNew<TInputs = any, TOutputs = any> {
  id: string;
  inputs: TaskInputs;
  execute(context: ExecutionContext): Promise<Record<string, any>>;
  run(inputs: Record<string, any>): Promise<Record<string, any>>;
  getTaskType(): TaskType;
}
```

#### 3.2. Reference-Based Task Input Resolution

Create a base implementation of the new task interface:

```typescript
export abstract class TaskBase implements TaskNew {
  constructor(
    readonly id: string,
    readonly inputs: TaskInputs,
    protected context: TaskContext
  ) {}

  abstract getTaskType(): TaskType;
  
  abstract run(inputs: Record<string, any>): Promise<Record<string, any>>;
  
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
  
  async execute(context: ExecutionContext): Promise<Record<string, any>> {
    // Resolve input references
    const taskInputs = await this.resolveInputs(context);
    
    // Execute task and validate outputs
    try {
      return await this.run(taskInputs);
    } catch (error) {
      throw new Error(
        `Task execution failed for ${String(this.getTaskType())} task ${this.id}: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }
}
```

**Testing Focus:**
- Input resolution with different reference patterns
- Parameter validation
- Error handling during reference resolution and execution
- Task execution lifecycle

### Phase 4: Task Implementation (Estimated: 1 week)

#### 4.1. LLM Task Implementation

```typescript
export class LlmTaskNew extends TaskBase {
  private aiClient: AiClient;
  
  constructor(
    id: string,
    inputs: TaskInputs,
    context: TaskContext,
    aiClient?: AiClient
  ) {
    super(id, inputs, context);
    this.aiClient = aiClient || createAiClient();
  }
  
  getTaskType(): TaskType {
    return TaskType.LLM;
  }
  
  async run(inputs: Record<string, any>): Promise<Record<string, any>> {
    const mainQuery = inputs.mainQuery || "";
    const content = inputs.content || "";
    
    // Create prompt from inputs
    const prompt = createPromptText(mainQuery, content, this.getTaskType());
    
    // Get AI completion
    const response = await this.aiClient.getCompletion(prompt);
    
    // Return standardized output format
    return {
      generatedContent: response.content,
      metadata: response.metadata || {}
    };
  }
}
```

#### 4.2. Search Task Implementation

```typescript
export class SearchTaskNew extends TaskBase {
  private searchClient: SearchClient;
  
  constructor(
    id: string,
    inputs: TaskInputs,
    context: TaskContext,
    searchClient?: SearchClient
  ) {
    super(id, inputs, context);
    this.searchClient = searchClient || createSearchClient();
  }
  
  getTaskType(): TaskType {
    return TaskType.SEARCH;
  }
  
  async run(inputs: Record<string, any>): Promise<Record<string, any>> {
    const query = inputs.query || "";
    const limit = inputs.limit || 5;
    
    // Perform search
    const results = await this.searchClient.search(query, limit);
    
    // Return standardized output
    return {
      results: results,
      metadata: {
        count: results.length,
        query: query
      }
    };
  }
}
```

#### 4.3. Simple Workflow Task

Create a basic implementation of the workflow task:

```typescript
export class WorkflowTaskNew extends TaskBase {
  constructor(
    id: string,
    inputs: TaskInputs,
    context: TaskContext,
    private eventBus: EventBus,
    private taskFactory: TaskFactoryLike
  ) {
    super(id, inputs, context);
  }
  
  getTaskType(): TaskType {
    return TaskType.WORKFLOW;
  }
  
  async run(inputs: Record<string, any>): Promise<Record<string, any>> {
    const { workflow } = inputs;
    const { config, inputs: workflowInputs } = workflow;
    
    // Create unique IDs for this workflow run
    const workflowRunId = crypto.randomUUID();
    
    // Create child workflow context
    const childContext: TaskContext = {
      rootTaskRunId: this.context.rootTaskRunId,
      taskRunId: workflowRunId,
      parentTaskRunId: this.context.taskRunId,
    };
    
    // Create tasks for the workflow
    const tasks = this.createWorkflowTasks(config, childContext);
    
    // Create new workflow state
    const workflowState = new WorkflowStateNew(config, tasks, workflowRunId);
    
    // Set workflow inputs
    workflowState.setArgs(workflowInputs);
    
    // Execute the workflow
    await this.executeWorkflow(workflowState);
    
    // Map outputs based on returns configuration
    const results: Record<string, any> = {};
    for (const [returnName, returnMapping] of Object.entries(config.returns)) {
      const returnValue = workflowState.resolveReference(returnMapping.reference);
      results[returnName] = returnValue;
    }
    
    return results;
  }
  
  // Implementation details for task creation and workflow execution
}
```

**Testing Focus:**
- Individual task implementations with mock dependencies
- Task output format consistency
- Workflow task execution and nested workflow handling
- Reference resolution within nested workflows

### Phase 5: Workflow Configuration and Factory (Estimated: 1 week)

#### 5.1. New Workflow Configuration Types

```typescript
// In shared/types.ts
export interface WorkflowConfigNew {
  id: string;
  args: Record<string, ArgumentDefinition>;
  tasks: TaskConfigNew[];
  returns: Record<string, ReturnMapping>;
}

export interface TaskConfigNew {
  id: string;
  type: TaskType;
  inputs: TaskInputs;
}
```

#### 5.2. Task Factory Implementation

```typescript
export class TaskFactoryNew {
  constructor(
    private eventBus: EventBus,
    private aiClient: AiClient,
    private searchClient: SearchClient
  ) {}
  
  createTask(config: TaskConfigNew, context: TaskContext): TaskNew {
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
      
      case TaskType.LOOP:
        // Implement loop task
      
      default:
        throw new Error(`Unknown task type: ${config.type}`);
    }
  }
  
  createWorkflowTasks(
    config: WorkflowConfigNew,
    parentContext: TaskContext
  ): TaskNew[] {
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
```

#### 5.3. Workflow Validation and Reference Analysis

```typescript
export class WorkflowValidatorNew {
  validateWorkflow(workflow: WorkflowConfigNew): void {
    // Basic schema validation
    workflowSchemaNew.parse(workflow);
    
    // Validate task ids are unique
    const taskIds = new Set<string>();
    for (const task of workflow.tasks) {
      if (taskIds.has(task.id)) {
        throw new Error(`Duplicate task ID: ${task.id}`);
      }
      taskIds.add(task.id);
    }
    
    // Validate references
    this.validateReferences(workflow, taskIds);
    
    // Check for circular dependencies
    this.detectCircularDependencies(workflow);
  }
  
  private validateReferences(
    workflow: WorkflowConfigNew,
    taskIds: Set<string>
  ): void {
    // Validate return references
    for (const [returnName, returnMapping] of Object.entries(workflow.returns)) {
      const { scope, path } = parseReference(returnMapping.reference);
      if (scope !== 'tasks') {
        throw new Error(`Return "${returnName}" must reference a task output`);
      }
      
      const taskId = path[0];
      if (!taskIds.has(taskId)) {
        throw new Error(`Return "${returnName}" references non-existent task "${taskId}"`);
      }
    }
    
    // Validate task input references
    for (const task of workflow.tasks) {
      for (const [inputName, inputValue] of Object.entries(task.inputs)) {
        if ("reference" in inputValue) {
          this.validateTaskInputReference(
            inputValue.reference, 
            task.id, 
            inputName, 
            taskIds, 
            workflow.args
          );
        }
      }
    }
  }
  
  private validateTaskInputReference(
    reference: string,
    taskId: string,
    inputName: string,
    taskIds: Set<string>,
    args: Record<string, ArgumentDefinition>
  ): void {
    const { scope, path } = parseReference(reference);
    
    if (scope === 'args') {
      const argName = path[0];
      if (!args[argName]) {
        throw new Error(
          `Task "${taskId}" input "${inputName}" references non-existent argument "${argName}"`
        );
      }
    } else if (scope === 'tasks') {
      const referencedTaskId = path[0];
      if (!taskIds.has(referencedTaskId)) {
        throw new Error(
          `Task "${taskId}" input "${inputName}" references non-existent task "${referencedTaskId}"`
        );
      }
      
      // Prevent self-reference
      if (referencedTaskId === taskId) {
        throw new Error(
          `Task "${taskId}" input "${inputName}" contains self-reference`
        );
      }
    } else {
      throw new Error(
        `Task "${taskId}" input "${inputName}" has invalid reference scope "${scope}"`
      );
    }
  }
  
  private detectCircularDependencies(workflow: WorkflowConfigNew): void {
    // Implement circular dependency detection using task references
  }
}
```

**Testing Focus:**
- Task creation with various configurations
- Reference validation for different scenarios
- Circular dependency detection
- Error handling during workflow initialization

### Phase 6: Execution Service (Estimated: 1 week)

#### 6.1. New Execution Service Implementation

```typescript
export class ExecutionServiceNew {
  constructor(
    private eventBus: EventBus,
    private taskFactory: TaskFactoryNew,
    private workflowValidator: WorkflowValidatorNew
  ) {}
  
  async executeWorkflow(
    config: WorkflowConfigNew,
    inputs: Record<string, any> = {}
  ): Promise<Record<string, any>> {
    // Validate workflow
    this.workflowValidator.validateWorkflow(config);
    
    // Create root workflow run ID
    const workflowRunId = crypto.randomUUID();
    
    // Create task context for workflow tasks
    const rootContext: TaskContext = {
      rootTaskRunId: workflowRunId,
      taskRunId: workflowRunId,
      parentTaskRunId: undefined,
    };
    
    // Create tasks from workflow config
    const tasks = this.taskFactory.createWorkflowTasks(config, rootContext);
    
    // Create workflow state
    const workflowState = new WorkflowStateNew(config, tasks, workflowRunId);
    
    // Set workflow arguments
    workflowState.setArgs(inputs);
    
    // Setup dependencies based on references
    workflowState.setupTaskDependencies();
    
    // Execute workflow
    await this.executeWorkflowTasks(workflowState);
    
    // Resolve outputs from returns configuration
    const results: Record<string, any> = {};
    for (const [returnName, returnMapping] of Object.entries(config.returns)) {
      const returnValue = workflowState.resolveReference(returnMapping.reference);
      results[returnName] = returnValue;
    }
    
    return results;
  }
  
  private async executeWorkflowTasks(workflowState: WorkflowStateNew): Promise<void> {
    // Find and execute ready tasks until completion
    while (!workflowState.isComplete()) {
      const readyTasks = workflowState.findReadyTasks();
      
      if (readyTasks.length === 0) {
        if (workflowState.hasRunningTasks()) {
          // Wait for running tasks to complete
          await new Promise(resolve => setTimeout(resolve, 100));
          continue;
        } else {
          // No ready tasks and nothing running - check for issues
          if (workflowState.hasPendingTasks()) {
            throw new Error("Deadlock detected: pending tasks with no ready tasks");
          }
          break;
        }
      }
      
      // Start all ready tasks concurrently
      await Promise.all(
        readyTasks.map(task => this.executeTask(task, workflowState))
      );
    }
  }
  
  private async executeTask(
    task: TaskNew,
    workflowState: WorkflowStateNew
  ): Promise<void> {
    try {
      // Mark task as running
      workflowState.markTaskAsRunning(task.id);
      
      // Emit task started event
      await this.eventBus.emit(
        EventFactory.createTaskStartedEvent({
          taskId: task.id,
          taskRunId: task.id,
          parentTaskRunId: undefined, // Set appropriately
          rootTaskRunId: workflowState.workflowRunId,
          taskType: task.getTaskType(),
        })
      );
      
      // Execute the task
      const result = await task.execute(workflowState.getExecutionContext());
      
      // Update workflow state with the results
      workflowState.completeTask(task.id, result);
      
      // Emit task completed event
      await this.eventBus.emit(
        EventFactory.createTaskCompletedEvent({
          taskRunId: task.id,
          parentTaskRunId: undefined, // Set appropriately
          taskType: task.getTaskType(),
          outputs: result,
        })
      );
    } catch (error) {
      // Handle and log error
      workflowState.failTask(task.id, error instanceof Error ? error.message : String(error));
      
      // Emit task failed event
      await this.eventBus.emit(
        EventFactory.createTaskFailedEvent({
          taskRunId: task.id,
          parentTaskRunId: undefined, // Set appropriately
          taskType: task.getTaskType(),
          error: error instanceof Error ? error.message : String(error),
        })
      );
    }
  }
}
```

**Testing Focus:**
- End-to-end workflow execution
- Parallel task execution based on dependencies
- Event emission during workflow execution
- Error handling and propagation

### Phase 7: Example Workflow Testing (Estimated: 2 days)

#### 7.1. Simple Test Workflows

Create several test workflows using the new format:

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

#### 7.2. Nested Workflow Test

Create more complex test workflows with nesting:

```json
{
  "id": "parentWorkflow",
  "args": {
    "topic": {
      "description": "Topic to research"
    }
  },
  "tasks": [
    {
      "id": "research",
      "type": "WORKFLOW",
      "inputs": {
        "workflow": {
          "value": {
            "config": {
              "id": "researchWorkflow",
              "args": {
                "query": {
                  "description": "Search query"
                }
              },
              "tasks": [
                {
                  "id": "search",
                  "type": "SEARCH",
                  "inputs": {
                    "query": {
                      "reference": "args.query"
                    }
                  }
                }
              ],
              "returns": {
                "results": {
                  "description": "Search results",
                  "reference": "tasks.search.results"
                }
              }
            },
            "inputs": {
              "query": {
                "reference": "args.topic"
              }
            }
          }
        }
      }
    },
    {
      "id": "analyze",
      "type": "LLM",
      "inputs": {
        "content": {
          "reference": "tasks.research.results"
        },
        "mainQuery": {
          "value": "Analyze these research results:"
        }
      }
    }
  ],
  "returns": {
    "analysis": {
      "description": "Analysis of research results",
      "reference": "tasks.analyze.generatedContent"
    }
  }
}
```

**Testing Focus:**
- Correct execution of simple workflows
- Proper reference resolution between tasks
- Nested workflow execution and parameter passing
- Integration with different task types

### Phase 8: Integration and Switchover (Estimated: 1 week)

#### 8.1. Schema Conversion Utility

```typescript
export function convertLegacyWorkflow(
  legacyWorkflow: Workflow
): WorkflowConfigNew {
  const args: Record<string, ArgumentDefinition> = {};
  const returns: Record<string, ReturnMapping> = {};
  
  // Convert input mappings to args
  for (const input of legacyWorkflow.inputs) {
    args[input.valueId] = {
      description: input.description
    };
  }
  
  // Create a mapping from valueId to task/output
  const valueIdToReference = new Map<string, string>();
  
  // Map task output valueIds to task references
  for (const task of legacyWorkflow.tasks) {
    for (const output of task.outputs) {
      valueIdToReference.set(
        output.valueId, 
        `tasks.${task.id}.${output.parameterName}`
      );
    }
  }
  
  // Convert tasks with new input format
  const tasks: TaskConfigNew[] = legacyWorkflow.tasks.map(task => {
    const newInputs: TaskInputs = {};
    
    for (const input of task.inputs) {
      if ("value" in input && input.value !== undefined) {
        // Static value
        newInputs[input.parameterName] = {
          value: input.value
        };
      } else {
        // Reference to another value
        const reference = valueIdToReference.get(input.valueId);
        if (reference) {
          // Reference to task output
          newInputs[input.parameterName] = {
            reference
          };
        } else {
          // Reference to workflow input
          newInputs[input.parameterName] = {
            reference: `args.${input.valueId}`
          };
        }
      }
    }
    
    return {
      id: task.id,
      type: task.type,
      inputs: newInputs
    };
  });
  
  // Convert output mappings to returns
  for (const output of legacyWorkflow.outputs) {
    const reference = valueIdToReference.get(output.valueId);
    if (reference) {
      returns[output.parameterName] = {
        description: output.description,
        reference
      };
    }
  }
  
  return {
    id: legacyWorkflow.id || "migrated-workflow",
    args,
    tasks,
    returns
  };
}
```

#### 8.2. Database Migration Script

Create a script to update workflow storage:

```typescript
async function migrateWorkflowsInDatabase(): Promise<void> {
  // Get all workflows from the database
  const workflows = await db.getAllWorkflows();
  
  // Convert and update each workflow
  for (const workflow of workflows) {
    try {
      const legacyConfig = JSON.parse(workflow.workflowConfig);
      const newConfig = convertLegacyWorkflow(legacyConfig);
      
      // Update the workflow with the new configuration
      await db.updateWorkflow(workflow.id, {
        ...workflow,
        workflowConfig: JSON.stringify(newConfig)
      });
      
      console.log(`Migrated workflow: ${workflow.id}`);
    } catch (error) {
      console.error(`Failed to migrate workflow ${workflow.id}:`, error);
    }
  }
}
```

#### 8.3. GraphQL Schema Updates

Update GraphQL schema definitions for the new parameter format:

```graphql
type ArgumentDefinition {
  description: String!
}

input ArgumentDefinitionInput {
  description: String!
}

type ReturnMapping {
  description: String!
  reference: String!
}

input ReturnMappingInput {
  description: String!
  reference: String!
}

input ParameterReferenceInput {
  reference: String!
}

input ParameterValueInput {
  value: JSON!
}

input TaskInputsInput {
  # Using unions isn't directly supported in GraphQL, so we need a wrapper type
  parameterName: String!
  reference: String
  value: JSON
}

type WorkflowConfig {
  id: String!
  args: JSON!
  tasks: [TaskConfig!]!
  returns: JSON!
}

input WorkflowConfigInput {
  id: String!
  args: JSON!
  tasks: [TaskConfigInput!]!
  returns: JSON!
}
```

**Testing Focus:**
- Legacy workflow conversion correctness
- Database migration script robustness
- GraphQL schema compatibility
- Client-side integration with new schema

### Phase 9: API and UI Updates (Estimated: 1 week)

#### 9.1. Update API Layer

Update resolvers to handle the new workflow structure:

```typescript
// In resolvers.ts
const resolvers = {
  Mutation: {
    createWorkflow: async (_, { input }, context) => {
      // Validate workflow configuration
      workflowValidator.validateWorkflow(input.workflowConfig);
      
      // Store the workflow
      const id = await workflowService.createWorkflow({
        name: input.name,
        description: input.description,
        workflowConfig: input.workflowConfig
      });
      
      return { id };
    },
    
    runWorkflow: async (_, { id, inputs }, context) => {
      // Convert inputs to the expected format
      const formattedInputs = formatWorkflowInputs(inputs);
      
      // Run the workflow
      const runId = await executionService.executeWorkflow(id, formattedInputs);
      
      return { runId };
    }
  },
  
  // Other resolvers...
}
```

#### 9.2. Update Client Code

Update client components for creating and editing workflows:

```tsx
function WorkflowForm({ workflow, onSubmit }) {
  // State for workflow configuration
  const [config, setConfig] = useState({
    id: workflow?.id || "",
    args: workflow?.args || {},
    tasks: workflow?.tasks || [],
    returns: workflow?.returns || {}
  });
  
  // Form handlers
  function handleAddArgument(name, description) {
    setConfig({
      ...config,
      args: {
        ...config.args,
        [name]: { description }
      }
    });
  }
  
  function handleAddTask(task) {
    setConfig({
      ...config,
      tasks: [...config.tasks, task]
    });
  }
  
  function handleAddReturn(name, description, reference) {
    setConfig({
      ...config,
      returns: {
        ...config.returns,
        [name]: { description, reference }
      }
    });
  }
  
  // Render form
  return (
    <div>
      {/* Form implementation */}
    </div>
  );
}
```

**Testing Focus:**
- API integration tests with new workflow format
- UI component tests for workflow creation/editing
- End-to-end tests for workflow execution
- Browser compatibility testing

### Phase 10: Documentation and Finalization (Estimated: 3 days)

#### 10.1. Update Documentation

Create comprehensive documentation for the new parameter system:

```markdown
# Workflow Parameter System

## Reference Syntax

References use dot notation to access workflow parameters and task outputs:

- `args.paramName` - Access workflow input parameters
- `tasks.taskId.outputName` - Access task output parameters

## Parameter Types

1. **Value Parameters**:
   ```json
   { "value": "static value" }
   ```

2. **Reference Parameters**:
   ```json
   { "reference": "args.document" }
   ```
```

#### 10.2. Create Migration Guide

Prepare a migration guide for existing workflow definitions:

```markdown
# Migrating Workflows to the Reference-Based Parameter System

## Why Migrate?

- Clearer data flow between tasks
- Easier debugging and maintenance
- Better workflow composition
- Explicit parameter contracts

## Migration Steps

1. Convert input parameter mappings to `args` definitions
2. Convert task parameter mappings to direct references
3. Convert output parameter mappings to `returns` definitions
```

#### 10.3. Add Example Workflows

Create example workflows demonstrating the new parameter system:

```json
{
  "id": "documentProcessor",
  "args": {
    "document": {
      "description": "Document to process"
    },
    "options": {
      "description": "Processing options"
    }
  },
  "tasks": [
    {
      "id": "extract",
      "type": "LLM",
      "inputs": {
        "content": {
          "reference": "args.document"
        },
        "mainQuery": {
          "value": "Extract key information from this document:"
        }
      }
    },
    {
      "id": "analyze",
      "type": "LLM",
      "inputs": {
        "content": {
          "reference": "tasks.extract.generatedContent"
        },
        "mainQuery": {
          "value": "Analyze the extracted information:"
        },
        "options": {
          "reference": "args.options"
        }
      }
    }
  ],
  "returns": {
    "analysis": {
      "description": "Document analysis results",
      "reference": "tasks.analyze.generatedContent"
    },
    "metadata": {
      "description": "Processing metadata",
      "reference": "tasks.analyze.metadata"
    }
  }
}
```

**Testing Focus:**
- Documentation correctness and clarity
- Migration guide effectiveness
- Example workflow functionality

## Implementation Timeline

Total estimated duration: **6-7 weeks**

1. **Phase 1**: Core Type System (1 week)
2. **Phase 2**: New Workflow State Implementation (1 week)
3. **Phase 3**: New Task Interface (1 week)
4. **Phase 4**: Task Implementation (1 week)
5. **Phase 5**: Workflow Configuration and Factory (1 week)
6. **Phase 6**: Execution Service (1 week)
7. **Phase 7**: Example Workflow Testing (2 days)
8. **Phase 8**: Integration and Switchover (1 week)
9. **Phase 9**: API and UI Updates (1 week)
10. **Phase 10**: Documentation and Finalization (3 days)

## Key Benefits of New System

1. **Explicit Data Flow**: Clear visualization of how data flows through workflows
2. **Self-Documenting**: Parameter references show exactly where data comes from
3. **Better Validation**: Can validate references during workflow definition
4. **Improved Modularity**: Treats workflows like functions with clear contracts
5. **Enhanced Testability**: Easier to test individual components
6. **Better Debugging**: Direct references make tracing data flow straightforward
7. **Simpler Mental Model**: Aligns with common programming concepts

## Implementation Considerations

1. **Performance**: Reference resolution is an O(n) operation dependent on path depth
2. **Edge Cases**: Handle undefined values, circular references, type mismatches
3. **Validation**: Ensure comprehensive validation of references during workflow definition
4. **Developer Experience**: Provide clear error messages for reference issues
5. **Extensibility**: Design for future enhancements (type checking, transformations)

## Special Handling for Loop Task

The loop task requires special consideration for the new parameter system:

```typescript
// Loop task implementation
export class LoopTaskNew extends TaskBase {
  async run(inputs: Record<string, any>): Promise<Record<string, any>> {
    const items = inputs.items || [];
    const maxIterations = inputs.maxIterations || items.length;
    const variable = inputs.variable || "item";
    
    const results = [];
    
    // Create execution context with loop variables
    for (let i = 0; i < Math.min(items.length, maxIterations); i++) {
      const loopItem = items[i];
      
      // Create context with current loop item
      const loopContext = {
        ...this.getBaseContext(),
        [variable]: loopItem,
        index: i
      };
      
      // Execute body task with loop context
      const result = await this.executeLoopBody(loopContext);
      results.push(result);
    }
    
    return {
      results,
      count: results.length
    };
  }
  
  // Loop body execution
}
```

## Next Steps After Migration

1. **Enhanced Type Safety**: Add parameter type definitions
2. **Reference Transformations**: Allow inline transformations of referenced values
3. **Visual Workflow Editor**: Create a UI that visualizes data flow
4. **Advanced Validation**: Add deeper validation of parameter compatibility
5. **Performance Optimizations**: Implement caching for reference resolution