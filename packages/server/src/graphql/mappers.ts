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
  RunStatus,
  TaskStatus,
  WorkflowRun,
  TaskRun,
} from "../../../shared/types";

/**
 * Maps database run status to GraphQL run status
 */
export function mapRunStatus(status: RunStatus): GraphQLRunStatus {
  // Map between enum values
  switch (status) {
    case RunStatus.RUNNING:
      return GraphQLRunStatus.Running;
    case RunStatus.COMPLETED:
      return GraphQLRunStatus.Completed;
    case RunStatus.FAILED:
      return GraphQLRunStatus.Failed;
    default:
      return GraphQLRunStatus.Running;
  }
}

/**
 * Maps GraphQL run status to database run status
 */
export function mapRunStatusToDb(status: GraphQLRunStatus): RunStatus {
  // Map between enum values
  switch (status) {
    case GraphQLRunStatus.Running:
      return RunStatus.RUNNING;
    case GraphQLRunStatus.Completed:
      return RunStatus.COMPLETED;
    case GraphQLRunStatus.Failed:
      return RunStatus.FAILED;
    default:
      return RunStatus.RUNNING;
  }
}

/**
 * Maps database task status to GraphQL task status
 */
export function mapTaskStatus(status: TaskStatus): GraphQLTaskStatus {
  // Map between enum values
  switch (status) {
    case TaskStatus.PENDING:
      return GraphQLTaskStatus.Pending;
    case TaskStatus.RUNNING:
      return GraphQLTaskStatus.Running;
    case TaskStatus.COMPLETED:
      return GraphQLTaskStatus.Completed;
    case TaskStatus.FAILED:
      return GraphQLTaskStatus.Failed;
    default:
      return GraphQLTaskStatus.Pending;
  }
}

/**
 * Maps GraphQL task status to database task status
 */
export function mapTaskStatusToDb(status: GraphQLTaskStatus): TaskStatus {
  // Map between enum values
  switch (status) {
    case GraphQLTaskStatus.Pending:
      return TaskStatus.PENDING;
    case GraphQLTaskStatus.Running:
      return TaskStatus.RUNNING;
    case GraphQLTaskStatus.Completed:
      return TaskStatus.COMPLETED;
    case GraphQLTaskStatus.Failed:
      return TaskStatus.FAILED;
    default:
      return TaskStatus.PENDING;
  }
}

/**
 * Maps database task run to GraphQL task run
 */
export function mapTaskRun(taskRun: TaskRun): GraphQLTaskRun {
  return {
    id: taskRun.id,
    taskId: taskRun.taskId,
    workflowRunId: taskRun.workflowRunId,
    status: mapTaskStatus(taskRun.status),
    startedAt: taskRun.startedAt || null,
    completedAt: taskRun.completedAt || null,
    output: taskRun.output,
    error: taskRun.error || null,
    parentTaskRunId: taskRun.parentTaskRunId || null,
    children: [],
  };
}

/**
 * Maps database workflow run to GraphQL workflow run
 */
export function mapWorkflowRun(workflowRun: WorkflowRun): GraphQLWorkflowRun {
  return {
    id: workflowRun.id,
    workflowId: workflowRun.workflowId,
    status: mapRunStatus(workflowRun.status),
    startedAt: workflowRun.startedAt,
    completedAt: workflowRun.completedAt || null,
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
): WorkflowRun {
  return {
    id: workflowRun.id,
    workflowId: workflowRun.workflowId,
    status: mapRunStatusToDb(workflowRun.status),
    startedAt: workflowRun.startedAt,
    completedAt: workflowRun.completedAt || undefined,
    output: workflowRun.output || undefined,
    error: workflowRun.error || undefined,
    tasks: workflowRun.tasks?.map(mapTaskRunToDb) || [],
  };
}

/**
 * Maps GraphQL task run to database task run
 */
export function mapTaskRunToDb(taskRun: GraphQLTaskRun): TaskRun {
  return {
    id: taskRun.id,
    taskId: taskRun.taskId,
    workflowRunId: taskRun.workflowRunId,
    status: mapTaskStatusToDb(taskRun.status),
    startedAt: taskRun.startedAt || undefined,
    completedAt: taskRun.completedAt || undefined,
    output: taskRun.output,
    error: taskRun.error || undefined,
    parentTaskRunId: taskRun.parentTaskRunId || undefined,
  };
}
