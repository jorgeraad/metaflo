import { Resolvers, RunStatus } from "../generated/graphql";
import { workflow_service } from "../services/workflow_service";
import { execution_service } from "../services/execution_service";
import { db } from "../db/database";
import * as crypto from "crypto";
import { WorkflowValidationError, WorkflowExecutionError } from "../errors";
import { WorkflowFactory } from "../workflow_factory";
import { map_workflow_run, map_run_status, map_task_status } from "./mappers";
import {
  WorkflowRun as DBWorkflowRun,
  TaskRun as DBTaskRun,
  RunStatus as DBRunStatus,
  TaskStatus as DBTaskStatus,
} from "../../../shared/types";

// Instantiate the workflow factory here since it's used in resolvers
const workflow_factory = new WorkflowFactory();

export const resolvers: Resolvers = {
  Query: {
    workflows: async () => {
      return workflow_service.list_workflows();
    },
    workflow: async (_, { id }) => {
      return workflow_service.get_workflow(id);
    },
    workflowRuns: async (_, { workflowId, status, startDate, endDate }) => {
      // Convert the enum to a string if present
      const statusStr = status ? status.toString() : undefined;
      return workflow_service.list_workflow_runs(
        workflowId,
        statusStr,
        startDate || undefined,
        endDate || undefined
      );
    },
    workflowRun: async (_, { workflowId, runId }) => {
      return workflow_service.get_workflow_run(runId);
    },
  },
  Mutation: {
    createWorkflow: async (_, { input }) => {
      return workflow_service.create_workflow(input);
    },
    updateWorkflow: async (_, { id, input }) => {
      return workflow_service.update_workflow(id, input);
    },
    deleteWorkflow: async (_, { id }) => {
      return workflow_service.delete_workflow(id);
    },
    runWorkflow: async (_, { id, inputs }) => {
      // Ensure we always pass an array to the service
      return execution_service.execute_workflow(id, inputs || []);
    },
  },
};
