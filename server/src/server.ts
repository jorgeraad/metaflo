import { ApolloServer } from '@apollo/server';
import { startStandaloneServer } from '@apollo/server/standalone';
import { readFileSync } from 'fs';
import * as path from 'path';
import { WorkflowFactory } from './workflow_factory';
import { Workflow, Task, WorkflowRun, TaskRun, TaskType, RunStatus } from '../../shared/types';
import { db } from './database';

const typeDefs = readFileSync(path.join(__dirname, 'schema.graphql'), 'utf-8');

interface Context {
  // Add auth and other context here later
}

interface QueryResolvers {
  workflows: () => Promise<Workflow[]>;
  workflow: (_: unknown, args: { id: string }) => Promise<Workflow | null>;
  workflowRuns: (
    _: unknown,
    args: {
      workflowId: string;
      status?: RunStatus;
      startDate?: string;
      endDate?: string;
    }
  ) => Promise<WorkflowRun[]>;
  workflowRun: (
    _: unknown,
    args: {
      workflowId: string;
      runId: string;
    }
  ) => Promise<WorkflowRun | null>;
}

interface MutationResolvers {
  createWorkflow: (
    _: unknown,
    args: {
      input: {
        name: string;
        description: string;
        tasks: Omit<Task, 'id'>[];
      };
    }
  ) => Promise<Workflow>;
  updateWorkflow: (
    _: unknown,
    args: {
      id: string;
      input: {
        name?: string;
        description?: string;
        tasks?: {
          id: string;
          type?: TaskType;
          name?: string;
          config?: Record<string, any>;
          dependsOn?: string[];
        }[];
      };
    }
  ) => Promise<Workflow>;
  deleteWorkflow: (_: unknown, args: { id: string }) => Promise<boolean>;
  runWorkflow: (_: unknown, args: { id: string }) => Promise<WorkflowRun>;
}

async function generateBlogPostInputs(userQuery: string) {
  return [
    {
      metadata: {
        id: "input.code-changes",
        description: "Sample code changes"
      },
      value: await processJsonFile(path.join(__dirname, '../data/inputs/filtered/commits.json'))
    },
    {
      metadata: {
        id: "input.web-pages",
        description: "Sample web pages visited"
      },
      value: {
        webPages: []
      }
    },
    {
      metadata: {
        id: "input.repo-files",
        description: "Contents of all repository files"
      },
      value: await processJsonFile(path.join(__dirname, '../data/inputs/filtered/repo_files.json'))
    },
    {
      metadata: {
        id: "input.user-query",
        description: "The user's request for what to write about"
      },
      value: {
        query: userQuery
      }
    }
  ];
}

async function processJsonFile(filePath: string): Promise<object> {
  try {
    return require(filePath);
  } catch (error) {
    console.error('Error processing JSON file:', error);
    throw error;
  }
}

const resolvers = {
  Query: {
    workflows: async () => {
      const entries = await db.listWorkflows();
      return entries.map(entry => JSON.parse(entry.workflow));
    },
    workflow: async (_, { id }: { id: string }) => {
      const entry = await db.getWorkflow(id);
      return entry ? JSON.parse(entry.workflow) : null;
    },
    workflowRuns: async (
      _,
      { workflowId, status, startDate, endDate }: {
        workflowId: string;
        status?: RunStatus;
        startDate?: string;
        endDate?: string;
      }
    ) => {
      const runs = await db.listWorkflowRuns(workflowId);
      return runs
        .filter(entry => {
          if (status && entry.run.status !== status) return false;
          if (startDate && entry.run.startedAt < startDate) return false;
          if (endDate && entry.run.startedAt > endDate) return false;
          return true;
        })
        .map(entry => entry.run);
    },
    workflowRun: async (
      _,
      { workflowId, runId }: { workflowId: string; runId: string }
    ) => {
      const entry = await db.getWorkflowRun(runId);
      return entry?.run || null;
    },
  } as QueryResolvers,

  Mutation: {
    createWorkflow: async (_, { input }) => {
      const tasks: Task[] = input.tasks.map((task, index) => ({
        ...task,
        id: `task-${index + 1}`
      }));

      const workflow: Workflow = {
        id: crypto.randomUUID(),
        name: input.name,
        description: input.description,
        tasks,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      await db.createWorkflow(workflow.id, JSON.stringify(workflow));
      return workflow;
    },
    updateWorkflow: async (_, { id, input }) => {
      const entry = await db.getWorkflow(id);
      if (!entry) {
        throw new Error(`Workflow with ID ${id} not found`);
      }

      const existingWorkflow = JSON.parse(entry.workflow) as Workflow;
      const updatedWorkflow: Workflow = {
        ...existingWorkflow,
        name: input.name ?? existingWorkflow.name,
        description: input.description ?? existingWorkflow.description,
        tasks: input.tasks
          ? input.tasks.map(task => ({
            ...task,
            type: task.type || 'CUSTOM',
            name: task.name || '',
            config: task.config || {},
            dependsOn: task.dependsOn || []
          }))
          : existingWorkflow.tasks,
        updatedAt: new Date().toISOString()
      };

      await db.updateWorkflow(id, JSON.stringify(updatedWorkflow));
      return updatedWorkflow;
    },
    deleteWorkflow: async (_, { id }) => {
      try {
        await db.deleteWorkflow(id);
        return true;
      } catch (error) {
        console.error('Error deleting workflow:', error);
        return false;
      }
    },
    runWorkflow: async (_, { id }) => {
      const workflowEntry = await db.getWorkflow(id);
      if (!workflowEntry) {
        throw new Error(`Workflow with ID ${id} not found`);
      }

      const runId = crypto.randomUUID();
      const startTime = new Date().toISOString();
      const workflow = await WorkflowFactory.fromJsonString(workflowEntry.workflow);

      // Create initial workflow run entry
      const workflowRun: WorkflowRun = {
        id: runId,
        workflowId: id,
        status: 'RUNNING',
        startedAt: startTime,
        tasks: []
      };

      await db.createWorkflowRun(runId, id, workflowRun);

      try {
        // Create task run entries for each task
        const taskRuns: TaskRun[] = workflow.tasks.map(task => ({
          id: crypto.randomUUID(),
          taskId: task.id,
          status: 'PENDING',
          startedAt: undefined,
          completedAt: undefined,
          output: null
        }));

        // Add task runs to workflow run
        workflowRun.tasks = taskRuns;
        await db.updateWorkflowRun(runId, workflowRun);

        // Create task run entries in database
        for (const taskRun of taskRuns) {
          await db.createTaskRun(taskRun.id, runId, taskRun.taskId, taskRun);
        }

        // Subscribe to task status changes
        workflow.onTaskStart = async (taskId: string) => {
          const taskRun = taskRuns.find(tr => tr.taskId === taskId);
          if (taskRun) {
            taskRun.status = 'RUNNING';
            taskRun.startedAt = new Date().toISOString();
            await db.updateTaskRun(taskRun.id, taskRun);

            // Update workflow run's tasks array
            workflowRun.tasks = taskRuns;
            await db.updateWorkflowRun(runId, workflowRun);
          }
        };

        workflow.onTaskComplete = async (taskId: string, output: any) => {
          const taskRun = taskRuns.find(tr => tr.taskId === taskId);
          if (taskRun) {
            taskRun.status = 'COMPLETED';
            taskRun.completedAt = new Date().toISOString();
            taskRun.output = output;
            await db.updateTaskRun(taskRun.id, taskRun);

            // Update workflow run's tasks array
            workflowRun.tasks = taskRuns;
            await db.updateWorkflowRun(runId, workflowRun);
          }
        };

        workflow.onTaskError = async (taskId: string, error: Error) => {
          const taskRun = taskRuns.find(tr => tr.taskId === taskId);
          if (taskRun) {
            taskRun.status = 'FAILED';
            taskRun.completedAt = new Date().toISOString();
            taskRun.error = error.message;
            await db.updateTaskRun(taskRun.id, taskRun);

            // Update workflow run's tasks array
            workflowRun.tasks = taskRuns;
            await db.updateWorkflowRun(runId, workflowRun);
          }
        };

        // Execute workflow
        const result = await workflow.evaluate([]);

        // Update workflow run status
        workflowRun.status = 'COMPLETED';
        workflowRun.completedAt = new Date().toISOString();
        workflowRun.duration = (new Date(workflowRun.completedAt).getTime() - new Date(startTime).getTime()).toString();

        await db.updateWorkflowRun(runId, workflowRun);
        return workflowRun;

      } catch (error) {
        console.error('Error running workflow:', error);

        // Update workflow run with failure status
        workflowRun.status = 'FAILED';
        workflowRun.completedAt = new Date().toISOString();
        workflowRun.duration = (new Date(workflowRun.completedAt).getTime() - new Date(startTime).getTime()).toString();

        await db.updateWorkflowRun(runId, workflowRun);
        return workflowRun;
      }
    }
  } as MutationResolvers
};

async function startServer() {
  const server = new ApolloServer<Context>({
    typeDefs,
    resolvers,
  });

  const { url } = await startStandaloneServer(server, {
    listen: { port: 3000 },
    context: async () => ({})
  });

  console.log(`🚀 Server ready at ${url}`);
}

startServer();