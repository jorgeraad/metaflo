import { Resolvers } from "./generated/graphql";
import { workflowService } from "../services/workflow_service";
import { executionService } from "../services/execution_service";
import { WorkflowFactory } from "../workflows/workflow_factory";
import { db } from "../db/database";
import { mapTaskRun } from "./mappers";
import { TaskRun as DbTaskRun } from "shared/types";

// Instantiate the workflow factory here since it's used in resolvers
const workflowFactory = new WorkflowFactory();

export const resolvers: Resolvers = {
  Query: {
    workflows: async () => {
      return workflowService.listWorkflows();
    },
    workflow: async (_, { id }) => {
      return workflowService.getWorkflow(id);
    },
    workflowRuns: async (_, { workflowId, status, startDate, endDate }) => {
      // Convert the enum to a string if present
      const statusStr = status ? status.toString() : undefined;
      return workflowService.listWorkflowRuns(
        workflowId,
        statusStr,
        startDate || undefined,
        endDate || undefined
      );
    },
    workflowRun: async (_, { workflowId, runId }) => {
      return workflowService.getWorkflowRun(runId);
    },
  },
  Mutation: {
    createWorkflow: async (_, { input }) => {
      return workflowService.createWorkflow(input);
    },
    updateWorkflow: async (_, { id, input }) => {
      return workflowService.updateWorkflow(id, input);
    },
    deleteWorkflow: async (_, { id }) => {
      return workflowService.deleteWorkflow(id);
    },
    runWorkflow: async (_, { id, inputs }) => {
      // Ensure we always pass an array to the service
      return executionService.executeWorkflow(id, inputs || []);
    },
  },
  TaskRun: {
    children: async (parent) => {
      try {
        // Get all task runs for the parent's workflow run
        const allTaskRuns = await db.listTaskRuns(parent.workflowRunId);

        // Find direct children of this task run
        return allTaskRuns
          .filter((taskRun) => taskRun.parentTaskRunId === parent.id)
          .map((taskRun) => mapTaskRun(taskRun));
      } catch (error) {
        console.error("Error resolving task run children:", error);
        return [];
      }
    },
  },
};
