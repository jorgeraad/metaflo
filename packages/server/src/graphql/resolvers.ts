import { Resolvers } from "./generated/graphql";
import { container } from "../container";
import { db } from "../db/database";
import { mapTaskRun } from "./mappers";
import { TaskRun as SharedTaskRun } from "../../../shared/types";
import { TaskRun as GraphQLTaskRun } from "./generated/graphql";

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
    workflows: async () => {
      const workflows = await container.workflowService.listWorkflows();
      return workflows;
    },
    workflow: async (_, { id }) => {
      const workflow = await container.workflowService.getWorkflow(id);
      if (!workflow) {
        return null;
      }
      return workflow;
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
      const createdWorkflow =
        await container.workflowService.createWorkflow(input);
      return createdWorkflow;
    },
    updateWorkflow: async (_, { id, input }) => {
      const updatedWorkflow = await container.workflowService.updateWorkflow(
        id,
        input
      );
      return updatedWorkflow;
    },
    deleteWorkflow: async (_, { id }) => {
      return container.workflowService.deleteWorkflow(id);
    },
    runWorkflow: async (_, { id, inputs }, context) => {
      // Get the workflow
      const workflow = await container.workflowService.getWorkflow(id);
      if (!workflow) {
        throw new Error(`Workflow with ID ${id} not found`);
      }

      // Execute workflow with inputs object (reference-based format)
      try {
        // Execute the workflow with the given inputs
        const workflowRunId = await container.executionService.executeWorkflow(
          id,
          inputs
        );

        // Update last run time
        await container.workflowService.updateWorkflow(id, {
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
