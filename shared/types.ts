// Common domain types shared between client and server
export type TaskType = 'LLM' | 'SEARCH' | 'CUSTOM';
export type RunStatus = 'RUNNING' | 'COMPLETED' | 'FAILED';
export type TaskStatus = 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED';

export interface ParameterMapping {
    valueId: string;
    parameterName: string;
    description: string;
    value?: any;
}

export interface WorkflowJson {
    id: string;
    inputs: ParameterMapping[];
    outputs: ParameterMapping[];
    tasks: Array<{
        id: string;
        type: 'LLM' | 'SEARCH';
        dependsOn: string[];
        inputs: ParameterMapping[];
        outputs: ParameterMapping[];
    }>;
}

export interface Workflow {
    id: string;
    name: string;
    description: string;
    workflowJson: WorkflowJson;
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
    workflowJson?: WorkflowJson;
}
export interface WorkflowValueMetadata {
    id: string;
    description: string;
}

export interface WorkflowValue<T = any> {
    metadata: WorkflowValueMetadata;
    value: T;
}

export type WorkflowInputs = Record<string, WorkflowValue>;