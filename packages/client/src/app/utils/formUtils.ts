import { ButtonProps, FormFieldProps } from "../types";
import { WorkflowConfig } from "../../../../shared/types";
import { omitDeep } from "@apollo/client/utilities";

export const formAnimations = {
  input: {
    focus: {
      scale: 1.02,
      y: -2,
      transition: { duration: 0.2 },
    },
    error: {
      x: [-2, 2, -2, 2, 0],
      transition: { duration: 0.4 },
    },
  },
  button: {
    tap: {
      scale: 0.98,
      transition: { duration: 0.1 },
    },
    hover: {
      y: -2,
      transition: { duration: 0.2 },
    },
    loading: {
      scale: [1, 0.98, 1],
      transition: {
        duration: 1,
        repeat: Infinity,
      },
    },
  },
  card: {
    hover: {
      y: -4,
      transition: { duration: 0.2 },
    },
    tap: {
      scale: 0.98,
      transition: { duration: 0.1 },
    },
  },
};

// Common validation patterns
export const validators = {
  required: (value: any) => {
    if (value === undefined || value === null || value === "") {
      return "This field is required";
    }
  },
  minLength: (min: number) => (value: string) => {
    if (value && value.length < min) {
      return `Must be at least ${min} characters`;
    }
  },
  maxLength: (max: number) => (value: string) => {
    if (value && value.length > max) {
      return `Must be no more than ${max} characters`;
    }
  },
  pattern: (regex: RegExp, message: string) => (value: string) => {
    if (value && !regex.test(value)) {
      return message;
    }
  },
  email: (value: string) => {
    const emailRegex = /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i;
    if (value && !emailRegex.test(value)) {
      return "Invalid email address";
    }
  },
  workflowName: (value: string) => {
    if (!/^[a-zA-Z0-9-_\s]{3,50}$/.test(value)) {
      return "Workflow name must be 3-50 characters and can only contain letters, numbers, spaces, hyphens, and underscores";
    }
  },
};

// Helper to combine multiple validators
export const combineValidators =
  (...validators: ((value: any) => string | undefined)[]) =>
  (value: any) => {
    for (const validator of validators) {
      const error = validator(value);
      if (error) return error;
    }
  };

// Common form field configurations
export const fieldConfigs = {
  workflowName: {
    label: "Workflow Name",
    placeholder: "Enter workflow name",
    validation: combineValidators(validators.required, validators.workflowName),
  },
  description: {
    label: "Description",
    placeholder: "Describe what your workflow does",
    validation: combineValidators(
      validators.required,
      validators.minLength(10),
      validators.maxLength(500)
    ),
  },
};

/**
 * Calculates and formats the duration between startedAt and completedAt timestamps
 * If completedAt is not provided, returns "In Progress"
 */
export function calculateDuration(
  startedAt: string,
  completedAt?: string
): string {
  if (!completedAt) return "In Progress";

  const startTime = new Date(startedAt).getTime();
  const endTime = new Date(completedAt).getTime();
  const durationMs = endTime - startTime;

  if (durationMs < 0) return "Invalid duration";

  const seconds = Math.floor(durationMs / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);

  if (hours > 0) {
    return `${hours}h ${minutes % 60}m ${seconds % 60}s`;
  } else if (minutes > 0) {
    return `${minutes}m ${seconds % 60}s`;
  } else {
    return `${seconds}s`;
  }
}

export function formatWorkflowConfig(workflowConfig: WorkflowConfig): string {
  // First, handle null values and strip GraphQL __typename fields
  const cleanConfig = JSON.parse(
    JSON.stringify(workflowConfig, (key, value) =>
      value === null ? undefined : value
    )
  );
  const withoutTypename = omitDeep(cleanConfig, "__typename");
  
  return JSON.stringify(withoutTypename, null, 2);
}

/**
 * Validates if a workflow configuration follows the reference-based parameter format.
 * Returns an array of validation errors, or an empty array if valid.
 */
export function validateWorkflowConfig(workflowConfig: any): string[] {
  const errors: string[] = [];
  
  // Basic structure validation
  if (!workflowConfig.id) errors.push("Workflow config must have an 'id' field");
  if (!workflowConfig.args) errors.push("Workflow config must have an 'args' field");
  if (!workflowConfig.tasks) errors.push("Workflow config must have a 'tasks' field");
  if (!workflowConfig.returns) errors.push("Workflow config must have a 'returns' field");
  
  // Task validation
  if (Array.isArray(workflowConfig.tasks)) {
    workflowConfig.tasks.forEach((task: any, index: number) => {
      if (!task.id) errors.push(`Task at index ${index} must have an 'id' field`);
      if (!task.type) errors.push(`Task at index ${index} must have a 'type' field`);
      if (!task.inputs) errors.push(`Task at index ${index} must have an 'inputs' field`);
      
      // Check parameter format if inputs exist
      if (task.inputs) {
        Object.entries(task.inputs).forEach(([paramName, param]: [string, any]) => {
          if (!param.type) {
            errors.push(`Parameter '${paramName}' in task '${task.id || index}' must have a 'type' field`);
          } else if (param.type === 'reference') {
            if (!param.reference) {
              errors.push(`Reference parameter '${paramName}' in task '${task.id || index}' must have a 'reference' field`);
            }
          } else if (param.type === 'value') {
            if (!('value' in param)) {
              errors.push(`Value parameter '${paramName}' in task '${task.id || index}' must have a 'value' field`);
            }
          } else {
            errors.push(`Unknown parameter type '${param.type}' in parameter '${paramName}' of task '${task.id || index}'`);
          }
        });
      }
    });
  }
  
  // Return mapping validation
  if (workflowConfig.returns) {
    Object.entries(workflowConfig.returns).forEach(([returnName, returnMapping]: [string, any]) => {
      if (!returnMapping.reference) {
        errors.push(`Return mapping '${returnName}' must have a 'reference' field`);
      }
    });
  }
  
  return errors;
}
