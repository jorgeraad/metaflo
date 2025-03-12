import { ApolloServer } from "@apollo/server";
import { startStandaloneServer } from "@apollo/server/standalone";
import { readFileSync } from "fs";
import * as path from "path";
import { WorkflowFactory } from "./workflow_factory";
import { WorkflowValidationError, WorkflowExecutionError } from "./errors";
import {
  Workflow as DBWorkflow,
  WorkflowRun as DBWorkflowRun,
  TaskRun as DBTaskRun,
  RunStatus as DBRunStatus,
  TaskStatus as DBTaskStatus,
  WorkflowConfig,
  Value,
} from "../../shared/types";
import { db } from "./db/database";
import * as crypto from "crypto";
import {
  Resolvers,
  RunStatus,
  TaskStatus,
  QueryResolvers,
  MutationResolvers,
  Workflow,
  WorkflowRun,
} from "./generated/graphql";
import {
  mapWorkflowRun,
  mapRunStatus,
  mapTaskStatus,
  mapWorkflowRunToDB,
  mapRunStatusToDB,
} from "./adapters";

const typeDefs = readFileSync(path.join(__dirname, "schema.graphql"), "utf-8");

export interface Context {
  // Add auth and other context here later
}

const workflowFactory = new WorkflowFactory();

const resolvers = {
  Query: {
    workflows: async () => {
      const entries = await db.listWorkflows();
      return entries.map((entry) => JSON.parse(entry.workflow));
    },
    workflow: async (_, { id }) => {
      const entry = await db.getWorkflow(id);
      return entry ? JSON.parse(entry.workflow) : null;
    },
    workflowRuns: async (_, { workflowId, status, startDate, endDate }) => {
      const runs = await db.listWorkflowRuns(workflowId);
      return runs
        .filter((entry) => {
          if (status && mapRunStatus(entry.run.status) !== status) return false;
          if (startDate && entry.run.startedAt < startDate) return false;
          if (endDate && entry.run.startedAt > endDate) return false;
          return true;
        })
        .map((entry) => mapWorkflowRun(entry.run));
    },
    workflowRun: async (_, { workflowId, runId }) => {
      const entry = await db.getWorkflowRun(runId);
      return entry?.run ? mapWorkflowRun(entry.run) : null;
    },
  },
  Mutation: {
    createWorkflow: async (_, { input }) => {
      const workflow = {
        id: crypto.randomUUID(),
        name: input.name,
        description: input.description,
        workflowConfig: input.workflowConfig,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      await db.createWorkflow(workflow.id, JSON.stringify(workflow));
      return workflow;
    },
    updateWorkflow: async (_, { id, input }) => {
      const entry = await db.getWorkflow(id);
      if (!entry) {
        throw new Error(`Workflow with id ${id} not found`);
      }

      const workflow = JSON.parse(entry.workflow);
      const updatedWorkflow = {
        ...workflow,
        name: input.name || workflow.name,
        description: input.description || workflow.description,
        workflowConfig: input.workflowConfig || workflow.workflowConfig,
        updatedAt: new Date().toISOString(),
      };

      await db.updateWorkflow(id, JSON.stringify(updatedWorkflow));
      return updatedWorkflow as Workflow;
    },
    deleteWorkflow: async (_, { id }) => {
      await db.deleteWorkflow(id);
      return true;
    },
    runWorkflow: async (_, { id, inputs = [] }) => {
      const entry = await db.getWorkflow(id);
      if (!entry) {
        throw new Error(`Workflow with id ${id} not found`);
      }

      const workflow = JSON.parse(entry.workflow);

      try {
        // Create a new workflow run
        const workflowRun: DBWorkflowRun = {
          id: crypto.randomUUID(),
          workflowId: id,
          status: "RUNNING" as DBRunStatus,
          startedAt: new Date().toISOString(),
          tasks: [],
        };

        // Save the initial workflow run
        await db.createWorkflowRun(workflowRun.id, id, workflowRun);

        // Convert inputs to the format expected by the workflow engine
        const workflowInputs = (inputs || []).map((input) => ({
          metadata: {
            id: input.metadata.id,
            description: input.metadata.description,
          },
          value: input.value,
        }));

        // Create and initialize the workflow engine
        const workflowEngine = await workflowFactory.fromConfig(
          workflow.workflowConfig
        );

        // Set up event handlers for task lifecycle events
        workflowEngine.onTaskStart = async (taskId: string) => {
          // Find task in the workflow config
          const taskConfig = workflow.workflowConfig.tasks.find(
            (t: any) => t.id === taskId
          );

          if (!taskConfig) {
            console.warn(`Task ${taskId} not found in workflow config`);
            return;
          }

          // Create a new task run entry
          const taskRun: DBTaskRun = {
            id: crypto.randomUUID(),
            taskId: taskId,
            status: "RUNNING" as DBTaskStatus,
            startedAt: new Date().toISOString(),
          };

          // Add task run to workflow run
          workflowRun.tasks.push(taskRun);

          // Update workflow run in database
          await db.updateWorkflowRun(workflowRun.id, workflowRun);

          // Optionally create a separate task run record if needed
          await db.createTaskRun(taskRun.id, workflowRun.id, taskId, taskRun);
        };

        workflowEngine.onTaskComplete = async (taskId: string, output: any) => {
          // Find the task run in the workflow run
          const taskRun = workflowRun.tasks.find((t) => t.taskId === taskId);

          if (taskRun) {
            // Update task run status
            taskRun.status = "COMPLETED" as DBTaskStatus;
            taskRun.completedAt = new Date().toISOString();
            taskRun.output = output;

            // Update workflow run in database
            await db.updateWorkflowRun(workflowRun.id, workflowRun);

            // Update task run in database
            await db.updateTaskRun(taskRun.id, taskRun);
          }
        };

        workflowEngine.onTaskError = async (taskId: string, error: Error) => {
          // Find the task run in the workflow run
          const taskRun = workflowRun.tasks.find((t) => t.taskId === taskId);

          if (taskRun) {
            // Update task run status
            taskRun.status = "FAILED" as DBTaskStatus;
            taskRun.completedAt = new Date().toISOString();
            taskRun.error = error.message;

            // Update workflow run in database
            await db.updateWorkflowRun(workflowRun.id, workflowRun);

            // Update task run in database
            await db.updateTaskRun(taskRun.id, taskRun);
          }
        };

        // Start workflow execution in the background to avoid blocking the response
        (async () => {
          try {
            // Execute the workflow with the provided inputs
            const outputs = await workflowEngine.evaluate(workflowInputs);

            // Update workflow run to completed
            workflowRun.status = "COMPLETED" as DBRunStatus;
            workflowRun.completedAt = new Date().toISOString();

            // Calculate duration if needed
            const startDate = new Date(workflowRun.startedAt);
            const endDate = new Date(workflowRun.completedAt);
            workflowRun.duration = (
              endDate.getTime() - startDate.getTime()
            ).toString();

            // Update workflow run in database
            await db.updateWorkflowRun(workflowRun.id, workflowRun);

            console.log(
              `Workflow ${id} completed successfully with ${outputs.length} outputs`
            );
          } catch (error) {
            // Update workflow run to failed
            workflowRun.status = "FAILED" as DBRunStatus;
            workflowRun.completedAt = new Date().toISOString();

            // Update workflow run in database
            await db.updateWorkflowRun(workflowRun.id, workflowRun);

            console.error(`Workflow ${id} failed execution:`, error);
          }
        })().catch((error) => {
          console.error(`Unhandled error in workflow execution:`, error);
        });

        // Return the GraphQL version of the workflow run immediately
        return mapWorkflowRun(workflowRun);
      } catch (error) {
        if (error instanceof WorkflowValidationError) {
          throw new Error(`Workflow validation error: ${error.message}`);
        } else if (error instanceof WorkflowExecutionError) {
          throw new Error(`Workflow execution error: ${error.message}`);
        } else {
          throw new Error(`Error running workflow: ${error}`);
        }
      }
    },
  },
} as Resolvers;

async function startServer() {
  const server = new ApolloServer<Context>({
    typeDefs,
    resolvers,
    plugins: [
      {
        async requestDidStart({ request, operationName }) {
          const timestamp = new Date().toISOString();
          console.log(
            `[${timestamp}] ${request.operationName || "query"} - ${operationName || "anonymous"}`
          );
        },
      },
    ],
  });

  const { url } = await startStandaloneServer(server, {
    listen: { port: 3000 },
    context: async () => ({}),
  });

  console.log(`🚀 Server ready at ${url}`);
}

startServer();
