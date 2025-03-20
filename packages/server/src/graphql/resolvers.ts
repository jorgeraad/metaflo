import { Resolvers } from "./generated/graphql";
import { container } from "../container";
import { db } from "../db/database";
import { mapTaskRun, mapWorkflowRun } from "./mappers";
import { Context } from "../server";
import { TaskRun as SharedTaskRun } from "../../../shared/types";
import { TaskRun as GraphQLTaskRun } from "./generated/graphql";

export const resolvers: Resolvers = {
  Query: {
    workflows: async () => {
      return container.workflowService.listWorkflows();
    },
    workflow: async (_, { id }) => {
      return container.workflowService.getWorkflow(id);
    },
    workflowRuns: async (_, { workflowId, status, startDate, endDate }) => {
      // Convert the enum to a string if present
      const statusStr = status ? status.toString() : undefined;
      const runs = await container.workflowService.listWorkflowRuns(
        workflowId,
        statusStr,
        startDate || undefined,
        endDate || undefined
      );

      return runs.map((run) => mapTaskRun(run as unknown as SharedTaskRun));
    },
    workflowRun: async (_, { workflowId, runId }) => {
      // Get the actual workflow run from the db directly to ensure we have a TaskRun
      const workflowRun = await db.getWorkflowRun(runId);
      if (!workflowRun) return null;

      // Ensure taskId is set - this is the workflow ID
      if (!workflowRun.taskId) {
        workflowRun.taskId = workflowId;
      }

      // Map it to the GraphQL type
      return mapTaskRun(workflowRun as SharedTaskRun);
    },
  },
  Mutation: {
    createWorkflow: async (_, { input }) => {
      return container.workflowService.createWorkflow(input);
    },
    updateWorkflow: async (_, { id, input }) => {
      return container.workflowService.updateWorkflow(id, input);
    },
    deleteWorkflow: async (_, { id }) => {
      return container.workflowService.deleteWorkflow(id);
    },
    runWorkflow: async (_, { id, inputs }, context) => {
      // Ensure we always pass an array to the service
      const workflowRunId = await container.executionService.executeWorkflow(
        id,
        inputs?.map((input) => {
          return {
            valueId: input.metadata.id,
            description: input.metadata.description,
            value: input.value,
          };
        }) || []
      );
      // Return the workflowRunId directly
      return workflowRunId;
    },
  },
  TaskRun: {
    children: async (parent) => {
      try {
        // Get all task runs for the parent's workflow run
        const allTaskRuns = await db.listTaskRuns(parent.rootTaskRunId);

        // Find direct children of this task run
        return allTaskRuns
          .filter((taskRun) => taskRun.parentTaskRunId === parent.id)
          .map((taskRun) => mapTaskRun(taskRun));
      } catch (error) {
        console.error("Error resolving task run children:", error);
        return [];
      }
    },
    // Add isWorkflowRun resolver to identify workflow-level task runs
    isWorkflowRun: (parent) => {
      // A task is a workflow run if it's its own root
      return parent.id === parent.rootTaskRunId;
    },
    // For backward compatibility with client code expecting WorkflowRun
    tasks: async (parent: GraphQLTaskRun) => {
      try {
        // Only resolve tasks if this is a workflow run (root task)
        if (parent.id !== parent.rootTaskRunId) {
          return [];
        }

        // Get all task runs for this workflow run
        const allTaskRuns = await db.listTaskRuns(parent.rootTaskRunId);

        // Return all tasks except the workflow task itself
        return allTaskRuns
          .filter((taskRun) => taskRun.id !== parent.id) // Skip the workflow task
          .map((taskRun) => mapTaskRun(taskRun));
      } catch (error) {
        console.error("Error resolving workflow run tasks:", error);
        return [];
      }
    },
    // For backward compatibility - provide workflowId as an alias for taskId on root tasks
    workflowId: (parent: GraphQLTaskRun) => {
      // Only return taskId as workflowId if this is a workflow run
      return parent.id === parent.rootTaskRunId ? parent.taskId : null;
    },
  },
  // Keep WorkflowRun resolver for backward compatibility
  WorkflowRun: {
    tasks: async (parent) => {
      try {
        // Get all task runs for this workflow run
        const allTaskRuns = await db.listTaskRuns(parent.id);

        // Return all tasks except the workflow task itself
        return allTaskRuns
          .filter((taskRun) => taskRun.id !== parent.id) // Skip the workflow task
          .map((taskRun) => mapTaskRun(taskRun));
      } catch (error) {
        console.error("Error resolving workflow run tasks:", error);
        return [];
      }
    },
    initiatedBy: async (parent) => {
      // Not implemented yet - we'll return null for now
      return null;
    },
  },
};
