import { 
  WorkflowService
} from '../services/workflow_service';
import { ExecutionServiceNew } from '../services/execution_service_new';
import { mapWorkflowNewToGraphQL, mapGraphQLToWorkflowNew } from './mappers_new';
import { convertLegacyWorkflow, convertToLegacyWorkflow } from '../workflows/workflow_converter';
import { Workflow } from '../../../shared/types';
import { WorkflowNew } from '../../../shared/types_new';

/**
 * GraphQL resolvers for the new reference-based parameter system
 */
export const resolversNew = {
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
    /**
     * Fetch all workflows using the new format
     */
    workflowsNew: async (_: any, __: any, { workflowService }: { workflowService: WorkflowService }) => {
      const workflows = await workflowService.getAllWorkflows();
      
      // Convert legacy workflows to new format
      const workflowsNew = workflows.map(workflow => {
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
      
      return workflowsNew;
    },
    
    /**
     * Fetch a single workflow by ID using the new format
     */
    workflowNew: async (_: any, { id }: { id: string }, { workflowService }: { workflowService: WorkflowService }) => {
      const workflow = await workflowService.getWorkflow(id);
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
    /**
     * Create a new workflow using reference-based format
     */
    createWorkflowNew: async (_: any, { input }: any, { workflowService }: { workflowService: WorkflowService }) => {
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
      
      const id = await workflowService.createWorkflow(workflow);
      
      // Return new format
      return {
        id,
        ...workflowNew,
        updatedAt: new Date().toISOString(),
        createdAt: new Date().toISOString()
      };
    },
    
    /**
     * Update an existing workflow using reference-based format
     */
    updateWorkflowNew: async (_: any, { id, input }: any, { workflowService }: { workflowService: WorkflowService }) => {
      // Get the existing workflow
      const existingWorkflow = await workflowService.getWorkflow(id);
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
      await workflowService.updateWorkflow(id, {
        name: updatedWorkflow.name,
        description: updatedWorkflow.description,
        workflowConfig: legacyConfig
      });
      
      // Return updated workflow in new format
      return mapWorkflowNewToGraphQL(updatedWorkflow);
    },
    
    /**
     * Delete a workflow
     */
    deleteWorkflowNew: async (_: any, { id }: { id: string }, { workflowService }: { workflowService: WorkflowService }) => {
      await workflowService.deleteWorkflow(id);
      return true;
    },
    
    /**
     * Run a workflow using reference-based parameters
     */
    runWorkflowNew: async (
      _: any, 
      { id, inputs }: { id: string, inputs: Record<string, any> }, 
      { 
        workflowService, 
        executionServiceNew 
      }: { 
        workflowService: WorkflowService,
        executionServiceNew: ExecutionServiceNew
      }
    ) => {
      // Get the workflow
      const workflow = await workflowService.getWorkflow(id);
      if (!workflow) {
        throw new Error(`Workflow with ID ${id} not found`);
      }
      
      // Convert to new format
      const newConfig = convertLegacyWorkflow(workflow.workflowConfig);
      
      // Execute workflow with new execution service
      try {
        const result = await executionServiceNew.executeWorkflow(newConfig, inputs);
        
        // Create run ID (this would normally come from workflow execution)
        const runId = `run-${Date.now()}`;
        
        // Update last run time
        await workflowService.updateWorkflow(id, {
          lastRun: new Date().toISOString()
        });
        
        return runId;
      } catch (error) {
        throw new Error(`Error executing workflow: ${error instanceof Error ? error.message : String(error)}`);
      }
    },
    
    /**
     * Convert a legacy workflow to the new format
     */
    convertToNewFormat: async (_: any, { id }: { id: string }, { workflowService }: { workflowService: WorkflowService }) => {
      const workflow = await workflowService.getWorkflow(id);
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
    
    /**
     * Convert a new format workflow to legacy format
     */
    convertToLegacyFormat: async (_: any, { id }: { id: string }, { workflowService }: { workflowService: WorkflowService }) => {
      const workflow = await workflowService.getWorkflow(id);
      if (!workflow) {
        throw new Error(`Workflow with ID ${id} not found`);
      }
      
      return workflow;
    }
  }
};