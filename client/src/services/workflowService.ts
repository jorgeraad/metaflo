import { Workflow, WorkflowRun, ApiResponse } from '../types';

const API_BASE_URL = 'http://localhost:3000';

class ApiError extends Error {
    constructor(
        message: string,
        public statusCode?: number,
        public details?: any
    ) {
        super(message);
        this.name = 'ApiError';
    }
}

async function handleResponse<T>(response: Response): Promise<T> {
    const data: ApiResponse<T> = await response.json();

    if (!response.ok) {
        throw new ApiError(
            data.error || 'An error occurred',
            response.status,
            data
        );
    }

    return data.data as T;
}

export const workflowService = {
    async list(): Promise<Workflow[]> {
        const response = await fetch(`${API_BASE_URL}/workflows`);
        return handleResponse<Workflow[]>(response);
    },

    async get(id: string): Promise<Workflow> {
        const response = await fetch(`${API_BASE_URL}/workflows/${id}`);
        return handleResponse<Workflow>(response);
    },

    async create(workflow: Omit<Workflow, 'id'>): Promise<Workflow> {
        const response = await fetch(`${API_BASE_URL}/workflows`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(workflow),
        });
        return handleResponse<Workflow>(response);
    },

    async update(id: string, workflow: Partial<Workflow>): Promise<Workflow> {
        const response = await fetch(`${API_BASE_URL}/workflows/${id}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(workflow),
        });
        return handleResponse<Workflow>(response);
    },

    async delete(id: string): Promise<void> {
        const response = await fetch(`${API_BASE_URL}/workflows/${id}`, {
            method: 'DELETE',
        });
        return handleResponse<void>(response);
    },

    async getRuns(workflowId: string): Promise<WorkflowRun[]> {
        const response = await fetch(`${API_BASE_URL}/workflows/${workflowId}/runs`);
        return handleResponse<WorkflowRun[]>(response);
    },

    async getRun(workflowId: string, runId: string): Promise<WorkflowRun> {
        const response = await fetch(`${API_BASE_URL}/workflows/${workflowId}/runs/${runId}`);
        return handleResponse<WorkflowRun>(response);
    },

    async executeWorkflow(workflowId: string): Promise<WorkflowRun> {
        const response = await fetch(`${API_BASE_URL}/workflows/${workflowId}/execute`, {
            method: 'POST',
        });
        return handleResponse<WorkflowRun>(response);
    }
};