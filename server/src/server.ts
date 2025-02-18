import { ApolloServer } from '@apollo/server';
import { startStandaloneServer } from '@apollo/server/standalone';
import { readFileSync } from 'fs';
import * as path from 'path';
import { WorkflowFactory } from './workflow_factory';
import { Workflow, Task, WorkflowRun, TaskType, RunStatus } from '../../shared/types';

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
      // TODO: Implement workflow storage/retrieval
      return [];
    },
    workflow: async (_, { id }: { id: string }) => {
      // TODO: Implement workflow retrieval by ID
      return null;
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
      // TODO: Implement run history storage/retrieval
      return [];
    },
    workflowRun: async (
      _,
      { workflowId, runId }: { workflowId: string; runId: string }
    ) => {
      // TODO: Implement run retrieval by ID
      return null;
    },
  } as QueryResolvers,

  Mutation: {
    createWorkflow: async (_, { input }) => {
      // TODO: Implement workflow creation
      const tasks: Task[] = input.tasks.map((task, index) => ({
        ...task,
        id: `task-${index + 1}`
      }));

      return {
        id: 'generated-id',
        name: input.name,
        description: input.description,
        tasks,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
    },
    updateWorkflow: async (_, { id, input }) => {
      // TODO: Implement workflow update
      const tasks = input.tasks?.map(task => ({
        ...task,
        type: task.type || 'CUSTOM',
        name: task.name || '',
        config: task.config || {},
        dependsOn: task.dependsOn || []
      })) || [];

      return {
        id,
        name: input.name || '',
        description: input.description || '',
        tasks,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
    },
    deleteWorkflow: async (_, { id }) => {
      // TODO: Implement workflow deletion
      return true;
    },
    runWorkflow: async (_, { id }) => {
      const workflowPath = path.join(__dirname, '../data/workflows/write_a_blog_post.json');
      const workflow = await WorkflowFactory.fromJson(workflowPath);

      // TODO: Replace with actual workflow retrieval and execution
      const query = "Write a blog post about the latest code changes in the repository";
      const result = await workflow.evaluate(await generateBlogPostInputs(query));
      return {
        id: 'generated-id',
        workflowId: id,
        status: 'COMPLETED' as RunStatus,
        startedAt: new Date().toISOString(),
        completedAt: new Date().toISOString(),
        tasks: []
      };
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