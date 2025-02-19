import { useQuery } from '@apollo/client';
import { GET_WORKFLOW, GET_WORKFLOWS } from '../services/graphql';
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { Workflow } from '../types';
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { useDataLoader } from './useDataLoader';

interface UseWorkflowDataOptions {
    workflowId?: string;
    autoLoad?: boolean;
}

export function useWorkflowData({ workflowId, autoLoad = true }: UseWorkflowDataOptions = {}) {
    const isSingleWorkflow = Boolean(workflowId);

    const query = isSingleWorkflow ? GET_WORKFLOW : GET_WORKFLOWS;
    const variables = isSingleWorkflow ? { id: workflowId } : {};

    const { data, loading, error, refetch } = useQuery(query, {
        variables,
        skip: !autoLoad
    });

    return {
        workflow: isSingleWorkflow ? data?.workflow : null,
        workflows: !isSingleWorkflow ? data?.workflows : [],
        loading,
        error,
        refetch
    };
}