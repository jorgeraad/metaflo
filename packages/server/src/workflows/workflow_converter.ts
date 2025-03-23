import { 
  TaskType, 
  TaskConfig, 
  WorkflowConfig,
  ParameterReference,
  ParameterValue,
  ParameterInput,
  ArgumentDefinition,
  ReturnMapping,
  TaskInputs,
  WorkflowConfigNew, 
  TaskConfigNew
} from '../../../shared/types';

/**
 * Converts a legacy workflow configuration to the new reference-based format
 * 
 * @param legacyWorkflow - The original workflow configuration using global value IDs
 * @returns A new workflow configuration using reference-based parameters
 */
export function convertLegacyWorkflow(
  legacyWorkflow: WorkflowConfig
): WorkflowConfigNew {
  // Create args from workflow inputs
  const args: Record<string, ArgumentDefinition> = {};
  for (const input of legacyWorkflow.inputs) {
    args[input.valueId] = {
      description: input.description
    };
  }
  
  // Create a mapping from valueId to task/output reference
  const valueIdToReference = new Map<string, string>();
  
  // Map task output valueIds to their task references
  for (const task of legacyWorkflow.tasks) {
    for (const output of task.outputs) {
      valueIdToReference.set(
        output.valueId, 
        `tasks.${task.id}.${output.parameterName}`
      );
    }
  }
  
  // Convert tasks with new input format
  const tasks: TaskConfigNew[] = legacyWorkflow.tasks.map(task => {
    const newInputs: TaskInputs = {};
    
    for (const input of task.inputs) {
      if (input.value !== undefined) {
        // Static value
        const paramValue: ParameterValue = {
          type: 'value',
          value: input.value
        };
        newInputs[input.parameterName] = paramValue;
      } else {
        // Reference to another value
        const reference = valueIdToReference.get(input.valueId);
        if (reference) {
          // Reference to task output
          const paramRef: ParameterReference = {
            type: 'reference',
            reference
          };
          newInputs[input.parameterName] = paramRef;
        } else {
          // Reference to workflow input
          const paramRef: ParameterReference = {
            type: 'reference',
            reference: `args.${input.valueId}`
          };
          newInputs[input.parameterName] = paramRef;
        }
      }
    }
    
    return {
      id: task.id,
      type: task.type,
      inputs: newInputs
    };
  });
  
  // Convert output mappings to returns
  const returns: Record<string, ReturnMapping> = {};
  for (const output of legacyWorkflow.outputs) {
    const reference = valueIdToReference.get(output.valueId);
    if (reference) {
      returns[output.parameterName] = {
        description: output.description,
        reference
      };
    } else {
      // If the output references a workflow input, we can map it directly
      returns[output.parameterName] = {
        description: output.description,
        reference: `args.${output.valueId}`
      };
    }
  }
  
  return {
    id: legacyWorkflow.inputs?.[0]?.valueId ? `workflow-${legacyWorkflow.inputs[0].valueId}` : "migrated-workflow",
    args,
    tasks,
    returns
  };
}

/**
 * Converts a new reference-based workflow configuration back to the legacy format
 * 
 * @deprecated This function is only maintained for backward compatibility during migration
 * and will be removed when the migration to reference-based parameters is complete.
 * 
 * @param newWorkflow - The new workflow configuration using reference-based parameters
 * @returns A legacy workflow configuration using global value IDs
 */
export function convertToLegacyWorkflow(
  newWorkflow: WorkflowConfigNew
): WorkflowConfig {
  // Generate unique IDs for all args and task outputs
  const argsValueIds = Object.keys(newWorkflow.args);
  const taskOutputValueIds = new Map<string, string>(); // Map of reference -> valueId
  
  // Create valueIds for all task outputs
  for (const task of newWorkflow.tasks) {
    // For simplicity, we'll assume task outputs match their ids
    // In a real implementation, we'd need to determine the actual output fields
    taskOutputValueIds.set(`tasks.${task.id}.output`, `${task.id}_output`);
    
    // For tasks with known output structures, we can be more specific
    if (task.type === TaskType.LLM) {
      taskOutputValueIds.set(`tasks.${task.id}.generatedContent`, `${task.id}_content`);
      taskOutputValueIds.set(`tasks.${task.id}.metadata`, `${task.id}_metadata`);
    } else if (task.type === TaskType.SEARCH) {
      taskOutputValueIds.set(`tasks.${task.id}.results`, `${task.id}_results`);
      taskOutputValueIds.set(`tasks.${task.id}.metadata`, `${task.id}_metadata`);
    }
  }
  
  // Create workflow inputs
  const inputs: ParameterMapping[] = argsValueIds.map(argId => ({
    valueId: argId,
    parameterName: argId,
    description: newWorkflow.args[argId].description,
    value: undefined
  }));
  
  // Create workflow outputs
  const outputs: ParameterMapping[] = Object.entries(newWorkflow.returns).map(([returnName, returnMapping]) => {
    const { reference, description } = returnMapping;
    let valueId: string;
    
    if (reference.startsWith('args.')) {
      // Direct reference to an input
      valueId = reference.substring(5); // Remove 'args.' prefix
    } else {
      // Reference to a task output
      valueId = taskOutputValueIds.get(reference) || `output_${returnName}`;
    }
    
    return {
      valueId,
      parameterName: returnName,
      description,
      value: undefined
    };
  });
  
  // Create tasks with appropriate input/output mappings
  const tasks: TaskConfig[] = newWorkflow.tasks.map(task => {
    // Create task inputs
    const taskInputs: ParameterMapping[] = Object.entries(task.inputs).map(([paramName, paramInput]) => {
      if ('type' in paramInput && paramInput.type === 'value') {
        // Static value
        return {
          valueId: `${task.id}_${paramName}_static`,
          parameterName: paramName,
          description: `Static value for ${paramName}`,
          value: paramInput.value
        };
      } else if ('type' in paramInput && paramInput.type === 'reference') {
        // Reference
        const reference = (paramInput as ParameterReference).reference;
        
        if (reference.startsWith('args.')) {
          // Reference to workflow input
          const argId = reference.substring(5); // Remove 'args.' prefix
          return {
            valueId: argId,
            parameterName: paramName,
            description: newWorkflow.args[argId]?.description || `Input ${paramName}`,
            value: undefined
          };
        } else {
          // Reference to task output
          const valueId = taskOutputValueIds.get(reference) || `${paramName}_ref`;
          return {
            valueId,
            parameterName: paramName,
            description: `Reference to ${reference}`,
            value: undefined
          };
        }
      } else {
        // Fallback (shouldn't happen with valid input)
        return {
          valueId: `${task.id}_${paramName}_unknown`,
          parameterName: paramName,
          description: `Unknown parameter ${paramName}`,
          value: undefined
        };
      }
    });
    
    // Create task outputs (based on task type conventions)
    const taskOutputs: ParameterMapping[] = [];
    
    if (task.type === TaskType.LLM) {
      taskOutputs.push({
        valueId: taskOutputValueIds.get(`tasks.${task.id}.generatedContent`) || `${task.id}_content`,
        parameterName: 'generatedContent',
        description: 'Generated content from LLM',
        value: undefined
      });
      taskOutputs.push({
        valueId: taskOutputValueIds.get(`tasks.${task.id}.metadata`) || `${task.id}_metadata`,
        parameterName: 'metadata',
        description: 'Metadata from LLM response',
        value: undefined
      });
    } else if (task.type === TaskType.SEARCH) {
      taskOutputs.push({
        valueId: taskOutputValueIds.get(`tasks.${task.id}.results`) || `${task.id}_results`,
        parameterName: 'results',
        description: 'Search results',
        value: undefined
      });
      taskOutputs.push({
        valueId: taskOutputValueIds.get(`tasks.${task.id}.metadata`) || `${task.id}_metadata`,
        parameterName: 'metadata',
        description: 'Search metadata',
        value: undefined
      });
    } else {
      // Generic output for other task types
      taskOutputs.push({
        valueId: taskOutputValueIds.get(`tasks.${task.id}.output`) || `${task.id}_output`,
        parameterName: 'output',
        description: `Output from ${task.type} task`,
        value: undefined
      });
    }
    
    return {
      id: task.id,
      type: task.type,
      inputs: taskInputs,
      outputs: taskOutputs
    };
  });
  
  return {
    id: newWorkflow.id, // Include id in the legacy workflow
    inputs,
    outputs,
    tasks
  };
}