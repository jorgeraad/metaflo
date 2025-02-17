import { ApolloClient, InMemoryCache, gql } from '@apollo/client';
import { Workflow, WorkflowRun } from '../types';
import {
    GET_WORKFLOWS,
    GET_WORKFLOW,
    GET_WORKFLOW_RUNS,
    GET_WORKFLOW_RUN,
    CREATE_WORKFLOW,
    UPDATE_WORKFLOW,
    DELETE_WORKFLOW,
    RUN_WORKFLOW,
    GENERATE_BLOG,
    SEARCH
} from './graphql';

export const client = new ApolloClient({
    uri: 'http://localhost:3000/graphql',
    cache: new InMemoryCache()
});

export const workflowService = {
    async list(): Promise<Workflow[]> {
        const { data } = await client.query({
            query: GET_WORKFLOWS
        });
        return data.workflows;
    },

    async get(id: string): Promise<Workflow> {
        const { data } = await client.query({
            query: GET_WORKFLOW,
            variables: { id }
        });
        return data.workflow;
    },

    async create(workflow: Omit<Workflow, 'id'>): Promise<Workflow> {
        const { data } = await client.mutate({
            mutation: CREATE_WORKFLOW,
            variables: { input: workflow }
        });
        return data.createWorkflow;
    },

    async update(id: string, workflow: Partial<Workflow>): Promise<Workflow> {
        const { data } = await client.mutate({
            mutation: UPDATE_WORKFLOW,
            variables: { id, input: workflow }
        });
        return data.updateWorkflow;
    },

    async delete(id: string): Promise<void> {
        await client.mutate({
            mutation: DELETE_WORKFLOW,
            variables: { id }
        });
    },

    async getRuns(workflowId: string, options?: {
        status?: string;
        startDate?: string;
        endDate?: string;
    }): Promise<WorkflowRun[]> {
        const { data } = await client.query({
            query: GET_WORKFLOW_RUNS,
            variables: { workflowId, ...options }
        });
        return data.workflowRuns;
    },

    async getRun(workflowId: string, runId: string): Promise<WorkflowRun> {
        const { data } = await client.query({
            query: GET_WORKFLOW_RUN,
            variables: { workflowId, runId }
        });
        return data.workflowRun;
    },

    async runWorkflow(workflowId: string): Promise<WorkflowRun> {
        const { data } = await client.mutate({
            mutation: RUN_WORKFLOW,
            variables: { id: workflowId }
        });
        return data.runWorkflow;
    },

    async generateBlog(query: string): Promise<{ content: string; metadata: any }> {
        const { data } = await client.query({
            query: GENERATE_BLOG,
            variables: { query }
        });
        return data.generateBlog;
    },

    async search(query: string): Promise<{ summary: string; metadata: any }> {
        const { data } = await client.query({
            query: SEARCH,
            variables: { query }
        });
        return data.search;
    }
};