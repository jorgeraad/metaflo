// Common domain types shared between client and server
export type TaskType = 'LLM' | 'SEARCH' | 'CUSTOM';
export type RunStatus = 'RUNNING' | 'COMPLETED' | 'FAILED';
export type TaskStatus = 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED';


// Maps global value IDs to task-specific parameter names, including metadata
export interface ParameterMapping {
    parameterName: string;   // Name of the parameter in the task's input/output type
    valueId: string;        // Global ID of the value to use
    description: string;    // Description of what this parameter represents
    value?: any;           // Optional static value that can be provided directly in the workflow definition
}

export interface WorkflowConfig {
    id: string;
    inputs: ParameterMapping[];
    outputs: ParameterMapping[];
    tasks: TaskConfig[];
}

export interface TaskConfig {
    id: string;
    type: 'LLM' | 'SEARCH';
    dependsOn: string[];
    inputs: ParameterMapping[];
    outputs: ParameterMapping[];
}

export interface Workflow {
    id: string;
    name: string;
    description: string;
    workflowConfig: WorkflowConfig;
    lastRun?: string;
    createdAt: string;
    updatedAt: string;
}

export interface WorkflowRun {
    id: string;
    workflowId: string;
    status: RunStatus;
    startedAt: string;
    completedAt?: string;
    duration?: string;
    tasks: TaskRun[];
}

export interface TaskRun {
    id: string;
    taskId: string;
    status: TaskStatus;
    startedAt?: string;
    completedAt?: string;
    output?: any;
    error?: string;
}

export interface UpdateWorkflowInput {
    name?: string;
    description?: string;
    workflowConfig?: WorkflowConfig;
}
export interface ValueMetadata {
    id: string;
    description: string;
}

export interface Value<T = any> {
    metadata: ValueMetadata;
    value: T;
}

export type WorkflowInputs = Record<string, Value>;