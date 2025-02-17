import { gql } from '@apollo/client';

export const GET_WORKFLOWS = gql`
  query GetWorkflows {
    workflows {
      id
      name
      description
      lastRun
      createdAt
      updatedAt
    }
  }
`;

export const GET_WORKFLOW = gql`
  query GetWorkflow($id: ID!) {
    workflow(id: $id) {
      id
      name
      description
      lastRun
      tasks {
        id
        type
        name
        config
        dependsOn
      }
      createdAt
      updatedAt
    }
  }
`;

export const GET_WORKFLOW_RUNS = gql`
  query GetWorkflowRuns($workflowId: ID!, $status: RunStatus, $startDate: String, $endDate: String) {
    workflowRuns(workflowId: $workflowId, status: $status, startDate: $startDate, endDate: $endDate) {
      id
      workflowId
      status
      startedAt
      completedAt
      duration
    }
  }
`;

export const GET_WORKFLOW_RUN = gql`
  query GetWorkflowRun($workflowId: ID!, $runId: ID!) {
    workflowRun(workflowId: $workflowId, runId: $runId) {
      id
      workflowId
      status
      startedAt
      completedAt
      duration
      tasks {
        id
        taskId
        status
        startedAt
        completedAt
        output
        error
      }
    }
  }
`;

export const GENERATE_BLOG = gql`
  query GenerateBlog($query: String!) {
    generateBlog(query: $query) {
      content
      metadata
    }
  }
`;

export const SEARCH = gql`
  query Search($query: String!) {
    search(query: $query) {
      summary
      metadata
    }
  }
`;

export const CREATE_WORKFLOW = gql`
  mutation CreateWorkflow($input: CreateWorkflowInput!) {
    createWorkflow(input: $input) {
      id
      name
      description
      tasks {
        id
        type
        name
        config
        dependsOn
      }
    }
  }
`;

export const UPDATE_WORKFLOW = gql`
  mutation UpdateWorkflow($id: ID!, $input: UpdateWorkflowInput!) {
    updateWorkflow(id: $id, input: $input) {
      id
      name
      description
      tasks {
        id
        type
        name
        config
        dependsOn
      }
    }
  }
`;

export const DELETE_WORKFLOW = gql`
  mutation DeleteWorkflow($id: ID!) {
    deleteWorkflow(id: $id)
  }
`;

export const RUN_WORKFLOW = gql`
  mutation RunWorkflow($id: ID!) {
    runWorkflow(id: $id) {
      id
      workflowId
      status
      startedAt
    }
  }
`;