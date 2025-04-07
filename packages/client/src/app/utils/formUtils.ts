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
  const milliseconds = durationMs % 1000;
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);

  if (hours > 0) {
    return `${hours}h ${minutes % 60}m ${seconds % 60}.${milliseconds.toString().padStart(3, "0")}s`;
  } else if (minutes > 0) {
    return `${minutes}m ${seconds % 60}.${milliseconds.toString().padStart(3, "0")}s`;
  } else {
    return `${seconds}.${milliseconds.toString().padStart(3, "0")}s`;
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
 * Performs basic structure validation on a workflow configuration.
 * Detailed validation is handled by the server.
 */
export function validateWorkflowConfig(workflowConfig: any): string[] {
  const errors: string[] = [];

  // Only keep the basic structure validation
  if (!workflowConfig.id)
    errors.push("Workflow config must have an 'id' field");
  if (!workflowConfig.args)
    errors.push("Workflow config must have an 'args' field");
  if (!workflowConfig.tasks)
    errors.push("Workflow config must have a 'tasks' field");
  if (!workflowConfig.returns)
    errors.push("Workflow config must have a 'returns' field");

  return errors;
}
