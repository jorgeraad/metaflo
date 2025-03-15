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
  // Map between enum values
  switch (status) {
    case DBRunStatus.RUNNING:
      return GraphQLRunStatus.Running;
    case DBRunStatus.COMPLETED:
      return GraphQLRunStatus.Completed;
    case DBRunStatus.FAILED:
      return GraphQLRunStatus.Failed;
    default:
      return GraphQLRunStatus.Running;
  }
}

/**
 * Maps GraphQL run status to database run status
 */
export function mapRunStatusToDb(status: GraphQLRunStatus): DBRunStatus {
  // Map between enum values
  switch (status) {
    case GraphQLRunStatus.Running:
      return DBRunStatus.RUNNING;
    case GraphQLRunStatus.Completed:
      return DBRunStatus.COMPLETED;
    case GraphQLRunStatus.Failed:
      return DBRunStatus.FAILED;
    default:
      return DBRunStatus.RUNNING;
  }
}

/**
 * Maps database task status to GraphQL task status
 */
export function mapTaskStatus(status: DBTaskStatus): GraphQLTaskStatus {
  // Map between enum values
  switch (status) {
    case DBTaskStatus.PENDING:
      return GraphQLTaskStatus.Pending;
    case DBTaskStatus.RUNNING:
      return GraphQLTaskStatus.Running;
    case DBTaskStatus.COMPLETED:
      return GraphQLTaskStatus.Completed;
    case DBTaskStatus.FAILED:
      return GraphQLTaskStatus.Failed;
    default:
      return GraphQLTaskStatus.Pending;
  }
}

/**
 * Maps GraphQL task status to database task status
 */
export function mapTaskStatusToDb(status: GraphQLTaskStatus): DBTaskStatus {
  // Map between enum values
  switch (status) {
    case GraphQLTaskStatus.Pending:
      return DBTaskStatus.PENDING;
    case GraphQLTaskStatus.Running:
      return DBTaskStatus.RUNNING;
    case GraphQLTaskStatus.Completed:
      return DBTaskStatus.COMPLETED;
    case GraphQLTaskStatus.Failed:
      return DBTaskStatus.FAILED;
    default:
      return DBTaskStatus.PENDING;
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
    output: workflowRun.output || null,
    error: workflowRun.error || null,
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
    output: workflowRun.output || undefined,
    error: workflowRun.error || undefined,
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
