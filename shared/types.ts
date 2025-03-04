// Common domain types shared between client and server
import { ParameterMapping, Task as TaskConfig, Workflow as WorkflowConfigZod } from '../server/src/validation/workflow_schema';

export enum TaskType {
    LLM = 'LLM',
    SEARCH = 'SEARCH',
    LOOP = 'LOOP'
}

export type RunStatus = 'RUNNING' | 'COMPLETED' | 'FAILED';
export type TaskStatus = 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED';

// Re-export Zod-generated types
export type { ParameterMapping, TaskConfig };

// Define WorkflowConfig using Zod-generated type
export type WorkflowConfig = WorkflowConfigZod;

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