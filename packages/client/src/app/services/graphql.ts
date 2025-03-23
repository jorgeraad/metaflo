import { gql } from "@apollo/client";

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
      workflowConfig {
        id
        args
        tasks {
          id
          type
          inputs
        }
        returns
      }
      lastRun
      createdAt
      updatedAt
    }
  }
`;

export const GET_WORKFLOW_RUNS = gql`
  query GetWorkflowRuns(
    $workflowId: ID!
    $status: TaskStatus
    $startDate: String
    $endDate: String
  ) {
    workflowRuns(
      workflowId: $workflowId
      status: $status
      startDate: $startDate
      endDate: $endDate
    ) {
      id
      taskId
      taskType
      status
      startedAt
      completedAt
      isWorkflowRun
    }
  }
`;

export const GET_WORKFLOW_RUN = gql`
  query GetWorkflowRun($workflowId: ID!, $runId: ID!) {
    workflowRun(workflowId: $workflowId, runId: $runId) {
      id
      taskId
      taskType
      status
      startedAt
      completedAt
      output
      error
      children {
        id
        taskId
        status
        startedAt
        completedAt
        output
        error
      }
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

export const CREATE_WORKFLOW = gql`
  mutation CreateWorkflow($input: CreateWorkflowInput!) {
    createWorkflow(input: $input) {
      id
      name
      description
      workflowConfig {
        id
        args
        tasks {
          id
          type
          inputs
        }
        returns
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
      workflowConfig {
        id
        args
        tasks {
          id
          type
          inputs
        }
        returns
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
  mutation RunWorkflow($id: ID!, $inputs: JSON!) {
    runWorkflow(id: $id, inputs: $inputs)
  }
`;
