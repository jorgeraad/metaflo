/**
 * Mappers to convert between database types and GraphQL types
 */

import {
  RunStatus as GraphQLRunStatus,
  TaskStatus as GraphQLTaskStatus,
  WorkflowRun as GraphQLWorkflowRun,
  TaskRun as GraphQLTaskRun,
} from "./generated/graphql";

import {
  RunStatus as DBRunStatus,
  TaskStatus as DBTaskStatus,
  WorkflowRun as DBWorkflowRun,
  TaskRun as DBTaskRun,
} from "../../../shared/types";

/**
 * Maps database run status to GraphQL run status
 */
export function mapRunStatus(status: DBRunStatus): GraphQLRunStatus {
  switch (status) {
    case "RUNNING":
      return GraphQLRunStatus.Running;
    case "COMPLETED":
      return GraphQLRunStatus.Completed;
    case "FAILED":
      return GraphQLRunStatus.Failed;
    default:
      return GraphQLRunStatus.Running;
  }
}

/**
 * Maps GraphQL run status to database run status
 */
export function mapRunStatusToDb(status: GraphQLRunStatus): DBRunStatus {
  switch (status) {
    case GraphQLRunStatus.Running:
      return "RUNNING";
    case GraphQLRunStatus.Completed:
      return "COMPLETED";
    case GraphQLRunStatus.Failed:
      return "FAILED";
    default:
      return "RUNNING";
  }
}

/**
 * Maps database task status to GraphQL task status
 */
export function mapTaskStatus(status: DBTaskStatus): GraphQLTaskStatus {
  switch (status) {
    case "PENDING":
      return GraphQLTaskStatus.Pending;
    case "RUNNING":
      return GraphQLTaskStatus.Running;
    case "COMPLETED":
      return GraphQLTaskStatus.Completed;
    case "FAILED":
      return GraphQLTaskStatus.Failed;
    default:
      return GraphQLTaskStatus.Pending;
  }
}

/**
 * Maps GraphQL task status to database task status
 */
export function mapTaskStatusToDb(status: GraphQLTaskStatus): DBTaskStatus {
  switch (status) {
    case GraphQLTaskStatus.Pending:
      return "PENDING";
    case GraphQLTaskStatus.Running:
      return "RUNNING";
    case GraphQLTaskStatus.Completed:
      return "COMPLETED";
    case GraphQLTaskStatus.Failed:
      return "FAILED";
    default:
      return "PENDING";
  }
}

/**
 * Maps database task run to GraphQL task run
 */
export function mapTaskRun(taskRun: DBTaskRun): GraphQLTaskRun {
  return {
    id: taskRun.id,
    taskId: taskRun.taskId,
    status: mapTaskStatus(taskRun.status),
    startedAt: taskRun.startedAt || null,
    completedAt: taskRun.completedAt || null,
    output: taskRun.output,
    error: taskRun.error || null,
  };
}

/**
 * Maps database workflow run to GraphQL workflow run
 */
export function mapWorkflowRun(workflowRun: DBWorkflowRun): GraphQLWorkflowRun {
  return {
    id: workflowRun.id,
    workflowId: workflowRun.workflowId,
    status: mapRunStatus(workflowRun.status),
    startedAt: workflowRun.startedAt,
    completedAt: workflowRun.completedAt || null,
    duration: workflowRun.duration || null,
    tasks: workflowRun.tasks.map(mapTaskRun),
    initiatedBy: null, // Not implemented yet
  };
}

/**
 * Maps GraphQL workflow run to database workflow run
 */
export function mapWorkflowRunToDb(
  workflowRun: GraphQLWorkflowRun
): DBWorkflowRun {
  return {
    id: workflowRun.id,
    workflowId: workflowRun.workflowId,
    status: mapRunStatusToDb(workflowRun.status),
    startedAt: workflowRun.startedAt,
    completedAt: workflowRun.completedAt || undefined,
    duration: workflowRun.duration || undefined,
    tasks: workflowRun.tasks?.map(mapTaskRunToDb) || [],
  };
}

/**
 * Maps GraphQL task run to database task run
 */
export function mapTaskRunToDb(taskRun: GraphQLTaskRun): DBTaskRun {
  return {
    id: taskRun.id,
    taskId: taskRun.taskId,
    status: mapTaskStatusToDb(taskRun.status),
    startedAt: taskRun.startedAt || undefined,
    completedAt: taskRun.completedAt || undefined,
    output: taskRun.output,
    error: taskRun.error || undefined,
  };
}
