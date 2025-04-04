import { Resolvers } from "./generated/graphql";
import { db } from "../db/database";
import { mapTaskRun, mapWorkflowRun } from "./mappers";
import { TaskRun as SharedTaskRun } from "../../../shared/types";
import {
  TaskRun as GraphQLTaskRun,
  WorkflowRun as GraphQLWorkflowRun,
} from "./generated/graphql";
import { Context } from "../server";

export const resolvers: Resolvers = {
  // Handle the discriminated union for ParameterInput
  ParameterInput: {
    __resolveType(obj: any) {
      if (obj.type === "reference") {
        return "ParameterReference";
      }
      if (obj.type === "value") {
        return "ParameterValue";
      }
      return null;
    },
  },
  Query: {
    workflows: async (_, __, context: Context) => {
      const workflows = await context.services.workflowService.listWorkflows();
      return workflows;
    },
    workflow: async (_, { id }, context: Context) => {
      const workflow = await context.services.workflowService.getWorkflow(id);
      if (!workflow) {
        return null;
      }
      return workflow;
    },
    workflowRuns: async (
      _,
      { workflowId, status, startDate, endDate },
      context: Context
    ) => {
      // Convert the enum to a string if present
      const statusStr = status ? status.toString() : undefined;

      // Get workflow runs from service - returns GraphQLWorkflowRun[]
      const runs = await context.services.workflowService.listWorkflowRuns(
        workflowId,
        statusStr,
        startDate || undefined,
        endDate || undefined
      );

      // Convert each GraphQLWorkflowRun to a TaskRun format by creating full task runs
      // This handles the type incompatibility between WorkflowRun and TaskRun
      return runs.map((run) => {
        // For each workflow run, create a TaskRun with required rootTaskRunId
        // We use the run's id as rootTaskRunId (workflow runs are their own root)
        return {
          ...run,
          rootTaskRunId: run.id,
          parentTaskRunId: null,
          // Map to GraphQL TaskRun format
          __typename: "TaskRun",
        } as unknown as GraphQLTaskRun;
      });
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
    createWorkflow: async (_, { input }, context: Context) => {
      const createdWorkflow =
        await context.services.workflowService.createWorkflow(input);
      return createdWorkflow;
    },
    updateWorkflow: async (_, { id, input }, context: Context) => {
      const updatedWorkflow =
        await context.services.workflowService.updateWorkflow(id, input);
      return updatedWorkflow;
    },
    deleteWorkflow: async (_, { id }, context: Context) => {
      return context.services.workflowService.deleteWorkflow(id);
    },
    runWorkflow: async (_, { id, inputs }, context: Context) => {
      // Get the workflow
      const workflow = await context.services.workflowService.getWorkflow(id);
      if (!workflow) {
        throw new Error(`Workflow with ID ${id} not found`);
      }

      try {
        // Execute the workflow with the given inputs
        const workflowRunId =
          await context.services.executionService.executeWorkflow(id, inputs);

        // Update last run time
        await context.services.workflowService.updateWorkflow(id, {
          lastRun: new Date().toISOString(),
        });

        return workflowRunId;
      } catch (error) {
        throw new Error(
          `Error executing workflow: ${error instanceof Error ? error.message : String(error)}`
        );
      }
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
