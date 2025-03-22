import { 
  ArgumentDefinition,
  ParameterReference,
  ParameterValue,
  ReturnMapping,
  TaskInputs
} from '../../../shared/types';
import { 
  TaskConfigNew,
  WorkflowConfigNew, 
  WorkflowNew 
} from '../../../shared/types_new';
import { Workflow } from '../../../shared/types';

/**
 * Maps a database WorkflowNew model to a GraphQL WorkflowNew type
 */
export function mapWorkflowNewToGraphQL(workflow: WorkflowNew): any {
  return {
    id: workflow.id,
    name: workflow.name,
    description: workflow.description,
    workflowConfig: mapWorkflowConfigToGraphQL(workflow.workflowConfig),
    lastRun: workflow.lastRun,
    createdAt: workflow.createdAt,
    updatedAt: workflow.updatedAt
  };
}

/**
 * Maps a WorkflowConfigNew to a GraphQL WorkflowConfigNew type
 */
function mapWorkflowConfigToGraphQL(config: WorkflowConfigNew): any {
  return {
    id: config.id,
    args: config.args,
    tasks: config.tasks.map(mapTaskConfigToGraphQL),
    returns: config.returns
  };
}

/**
 * Maps a TaskConfigNew to a GraphQL TaskConfigNew type
 */
function mapTaskConfigToGraphQL(task: TaskConfigNew): any {
  return {
    id: task.id,
    type: task.type,
    inputs: task.inputs
  };
}

/**
 * Maps a GraphQL input to a WorkflowNew model
 */
export function mapGraphQLToWorkflowNew(input: any): WorkflowNew {
  return {
    id: input.id || '',
    name: input.name,
    description: input.description,
    workflowConfig: mapGraphQLToWorkflowConfig(input.workflowConfig),
    lastRun: input.lastRun,
    createdAt: input.createdAt || new Date().toISOString(),
    updatedAt: input.updatedAt || new Date().toISOString()
  };
}

/**
 * Maps a GraphQL WorkflowConfigNewInput to a WorkflowConfigNew
 */
function mapGraphQLToWorkflowConfig(input: any): WorkflowConfigNew {
  return {
    id: input.id,
    args: mapGraphQLToArgs(input.args),
    tasks: input.tasks.map(mapGraphQLToTaskConfig),
    returns: mapGraphQLToReturns(input.returns)
  };
}

/**
 * Maps GraphQL args object to a typed args object
 */
function mapGraphQLToArgs(args: any): Record<string, ArgumentDefinition> {
  const typedArgs: Record<string, ArgumentDefinition> = {};
  
  for (const [key, value] of Object.entries(args)) {
    typedArgs[key] = {
      description: (value as any).description
    };
  }
  
  return typedArgs;
}

/**
 * Maps GraphQL returns object to a typed returns object
 */
function mapGraphQLToReturns(returns: any): Record<string, ReturnMapping> {
  const typedReturns: Record<string, ReturnMapping> = {};
  
  for (const [key, value] of Object.entries(returns)) {
    typedReturns[key] = {
      description: (value as any).description,
      reference: (value as any).reference
    };
  }
  
  return typedReturns;
}

/**
 * Maps a GraphQL TaskConfigNewInput to a TaskConfigNew
 */
function mapGraphQLToTaskConfig(input: any): TaskConfigNew {
  return {
    id: input.id,
    type: input.type,
    inputs: mapGraphQLToTaskInputs(input.inputs)
  };
}

/**
 * Maps GraphQL task inputs to typed TaskInputs
 */
function mapGraphQLToTaskInputs(inputs: any): TaskInputs {
  const typedInputs: TaskInputs = {};
  
  for (const [key, value] of Object.entries(inputs)) {
    if ((value as any).type === 'reference') {
      typedInputs[key] = {
        type: 'reference',
        reference: (value as any).reference
      } as ParameterReference;
    } else {
      typedInputs[key] = {
        type: 'value',
        value: (value as any).value
      } as ParameterValue;
    }
  }
  
  return typedInputs;
}