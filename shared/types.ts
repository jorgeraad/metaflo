// Common domain types shared between client and server
export type TaskType = 'LLM' | 'SEARCH' | 'CUSTOM';
export type RunStatus = 'RUNNING' | 'COMPLETED' | 'FAILED';
export type TaskStatus = 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED';

export interface Workflow {
    id: string;
    name: string;
    description: string;
    lastRun?: string;
    tasks: Task[];
    createdAt: string;
    updatedAt: string;
}

export interface Task {
    id: string;
    type: TaskType;
    name: string;
    config: Record<string, any>;
    dependsOn: string[];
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
    tasks?: UpdateTaskInput[];
}

export interface UpdateTaskInput {
    id: string;
    type?: TaskType;
    name?: string;
    config?: Record<string, any>;
    dependsOn?: string[];
}