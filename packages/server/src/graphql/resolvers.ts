import { Resolvers } from "./generated/graphql";
import { container } from "../container";
import { db } from "../db/database";
import { mapTaskRun, mapWorkflowRun } from "./mappers";
import { Context } from "../server";
import { 
  TaskRun as SharedTaskRun, 
  WorkflowNew,
  Workflow
} from "../../../shared/types";
import { TaskRun as GraphQLTaskRun } from "./generated/graphql";
import { 
  convertLegacyWorkflow, 
  convertToLegacyWorkflow 
} from "../workflows/workflow_converter";
import { 
  mapWorkflowNewToGraphQL, 
  mapGraphQLToWorkflowNew, 
  mapGraphQLToWorkflowConfig 
} from './mappers_new';

export const resolvers: Resolvers = {
  // Handle the discriminated union for ParameterInput
  ParameterInput: {
    __resolveType(obj: any) {
      if (obj.type === 'reference') {
        return 'ParameterReference';
      }
      if (obj.type === 'value') {
        return 'ParameterValue';
      }
      return null;
    }
  },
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
    
    // New format workflow queries
    workflowsNew: async () => {
      const workflows = await container.workflowService.listWorkflows();
      
      // Convert legacy workflows to new format
      return workflows.map((workflow: any) => {
        const newConfig = convertLegacyWorkflow(workflow.workflowConfig);
        
        const workflowNew: WorkflowNew = {
          id: workflow.id,
          name: workflow.name,
          description: workflow.description,
          workflowConfig: newConfig,
          lastRun: workflow.lastRun,
          createdAt: workflow.createdAt,
          updatedAt: workflow.updatedAt
        };
        
        return mapWorkflowNewToGraphQL(workflowNew);
      });
    },
    
    workflowNew: async (_: any, { id }: { id: string }) => {
      const workflow = await container.workflowService.getWorkflow(id);
      if (!workflow) {
        return null;
      }
      
      // Convert to new format
      const newConfig = convertLegacyWorkflow(workflow.workflowConfig);
      
      const workflowNew: WorkflowNew = {
        id: workflow.id,
        name: workflow.name,
        description: workflow.description,
        workflowConfig: newConfig,
        lastRun: workflow.lastRun,
        createdAt: workflow.createdAt,
        updatedAt: workflow.updatedAt
      };
      
      return mapWorkflowNewToGraphQL(workflowNew);
    }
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
    
    // New reference-based parameter mutations
    createWorkflowNew: async (_: any, { input }: { input: any }) => {
      // Convert GraphQL input to domain model
      const workflowNew = mapGraphQLToWorkflowNew(input);
      
      // Convert to legacy format for storage (until database is migrated)
      const legacyConfig = convertToLegacyWorkflow(workflowNew.workflowConfig);
      
      // Create workflow with legacy format
      const workflow: Workflow = {
        id: '',
        name: workflowNew.name,
        description: workflowNew.description,
        workflowConfig: legacyConfig,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      
      const id = await container.workflowService.createWorkflow(workflow);
      
      // Return new format, avoiding duplicate id property
      return {
        ...workflowNew,
        id,
        updatedAt: new Date().toISOString(),
        createdAt: new Date().toISOString()
      };
    },
    
    updateWorkflowNew: async (_: any, { id, input }: { id: string, input: any }) => {
      // Get the existing workflow
      const existingWorkflow = await container.workflowService.getWorkflow(id);
      if (!existingWorkflow) {
        throw new Error(`Workflow with ID ${id} not found`);
      }
      
      // Create updated workflow model
      const updatedWorkflow: WorkflowNew = {
        id,
        name: input.name || existingWorkflow.name,
        description: input.description || existingWorkflow.description,
        workflowConfig: input.workflowConfig ? 
          mapGraphQLToWorkflowConfig(input.workflowConfig) : 
          convertLegacyWorkflow(existingWorkflow.workflowConfig),
        lastRun: existingWorkflow.lastRun,
        createdAt: existingWorkflow.createdAt,
        updatedAt: new Date().toISOString()
      };
      
      // Convert to legacy format for storage
      const legacyConfig = convertToLegacyWorkflow(updatedWorkflow.workflowConfig);
      
      // Update workflow with service
      await container.workflowService.updateWorkflow(id, {
        name: updatedWorkflow.name,
        description: updatedWorkflow.description,
        workflowConfig: legacyConfig
      });
      
      // Return updated workflow in new format
      return mapWorkflowNewToGraphQL(updatedWorkflow);
    },
    
    deleteWorkflowNew: async (_: any, { id }: { id: string }) => {
      await container.workflowService.deleteWorkflow(id);
      return true;
    },
    
    runWorkflowNew: async (_: any, { id, inputs }: { id: string, inputs: Record<string, any> }, context: any) => {
      // Get the workflow
      const workflow = await container.workflowService.getWorkflow(id);
      if (!workflow) {
        throw new Error(`Workflow with ID ${id} not found`);
      }
      
      // Convert to new format if needed
      const newConfig = convertLegacyWorkflow(workflow.workflowConfig);
      
      // Execute workflow with the unified execution service
      try {
        // Call the executeWorkflow method with object inputs
        const workflowRunId = await container.executionService.executeWorkflow(id, inputs);
        
        // Update last run time
        await container.workflowService.updateWorkflow(id, {
          lastRun: new Date().toISOString()
        });
        
        return workflowRunId;
      } catch (error) {
        throw new Error(`Error executing workflow: ${error instanceof Error ? error.message : String(error)}`);
      }
    },
    
    convertToNewFormat: async (_: any, { id }: { id: string }) => {
      const workflow = await container.workflowService.getWorkflow(id);
      if (!workflow) {
        throw new Error(`Workflow with ID ${id} not found`);
      }
      
      // Convert to new format
      const newConfig = convertLegacyWorkflow(workflow.workflowConfig);
      
      const workflowNew: WorkflowNew = {
        id: workflow.id,
        name: workflow.name,
        description: workflow.description,
        workflowConfig: newConfig,
        lastRun: workflow.lastRun,
        createdAt: workflow.createdAt,
        updatedAt: workflow.updatedAt
      };
      
      return mapWorkflowNewToGraphQL(workflowNew);
    },
    
    convertToLegacyFormat: async (_: any, { id }: { id: string }) => {
      const workflow = await container.workflowService.getWorkflow(id);
      if (!workflow) {
        throw new Error(`Workflow with ID ${id} not found`);
      }
      
      return workflow;
    }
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
