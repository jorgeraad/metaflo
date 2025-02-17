import { ApolloServer } from '@apollo/server';
import { startStandaloneServer } from '@apollo/server/standalone';
import { readFileSync } from 'fs';
import * as path from 'path';
import { WorkflowFactory } from './workflow_factory';
import { GraphQLWorkflow, GraphQLTask, WorkflowRun, TaskType, RunStatus } from './model/workflow';

const typeDefs = readFileSync(path.join(__dirname, 'schema.graphql'), 'utf-8');

interface Context {
  // Add auth and other context here later
}

interface QueryResolvers {
  workflows: () => Promise<GraphQLWorkflow[]>;
  workflow: (_: unknown, args: { id: string }) => Promise<GraphQLWorkflow | null>;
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
  generateBlog: (
    _: unknown,
    args: { query: string }
  ) => Promise<{ content: string; metadata: Record<string, any> }>;
  search: (
    _: unknown,
    args: { query: string }
  ) => Promise<{ summary: string; metadata: Record<string, any> }>;
}

interface MutationResolvers {
  createWorkflow: (
    _: unknown,
    args: {
      input: {
        name: string;
        description: string;
        tasks: Omit<GraphQLTask, 'id'>[];
      };
    }
  ) => Promise<GraphQLWorkflow>;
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
  ) => Promise<GraphQLWorkflow>;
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
    generateBlog: async (_, { query }: { query: string }) => {
      try {
        const workflowPath = path.join(__dirname, '../data/workflows/write_a_blog_post.json');
        const workflow = await WorkflowFactory.fromJson(workflowPath);
        const inputs = await generateBlogPostInputs(query);
        const result = await workflow.evaluate(inputs);

        return {
          content: result[0].value.content,
          metadata: {
            query,
            timestamp: new Date().toISOString()
          }
        };
      } catch (error) {
        console.error('Error executing blog post workflow:', error);
        throw error;
      }
    },
    search: async (_, { query }: { query: string }) => {
      try {
        const workflowPath = path.join(__dirname, '../data/workflows/summarize_search_results.json');
        const workflow = await WorkflowFactory.fromJson(workflowPath);
        const inputs = [{
          metadata: {
            id: "search.user-query",
            description: "User's search query"
          },
          value: {
            query
          }
        }];

        const results = await workflow.evaluate(inputs);
        return {
          summary: results[0].value.summary,
          metadata: {
            query,
            timestamp: new Date().toISOString()
          }
        };
      } catch (error) {
        console.error('Error executing search workflow:', error);
        throw error;
      }
    }
  } as QueryResolvers,

  Mutation: {
    createWorkflow: async (_, { input }) => {
      // TODO: Implement workflow creation
      const tasks: GraphQLTask[] = input.tasks.map((task, index) => ({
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
        type: task.type || TaskType.CUSTOM,
        name: task.name || '',
        config: task.config || {},
        dependsOn: task.dependsOn || []
      })) || [];

      return {
        id,
        name: input.name || '',
        description: input.description || '',
        tasks,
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
      const result = await workflow.evaluate([]);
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