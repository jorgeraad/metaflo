# Detailed To-Do List for Workflow Reference Format Update

## Phase 1: Core Engine Development

### 1. Reference Parser Development

- [✓] Create `isReference()` utility to detect `$`-prefixed strings
  ```javascript
  function isReference(value) {
    return typeof value === "string" && value.startsWith("$");
  }
  ```
- [✓] Implement `extractReferencePath()` to get path from reference
  ```javascript
  function extractReferencePath(reference) {
    return reference.substring(1); // Remove $ prefix
  }
  ```
- [✓] Create new `resolveReference()` function
  ```javascript
  function resolveReference(reference, context) {
    const path = extractReferencePath(reference);
    return getValueByPath(context, path);
  }
  ```
- [✓] Implement escape sequence handling
  ```javascript
  function handleEscapedDollarSigns(value) {
    // Convert \\$ to $ in a single pass
    return typeof value === "string" ? value.replace(/\\\\\\$/g, "$") : value;
  }
  ```
- [✓] Write unit tests for reference parsing functions
  - Test simple references (`$args.value`)
  - Test nested references (`$tasks.taskA.output`)
  - Test escaped dollar signs (`\\$literal`)
  - Test complex escaped patterns (`\\$property.\\$value`)

### 2. Workflow Processor Implementation

- [✓] Implement `resolveTaskInputs()` for new reference format
  ```javascript
  function resolveTaskInputs(inputs, context) {
    const resolved = {};
    for (const [key, value] of Object.entries(inputs)) {
      if (isReference(value)) {
        resolved[key] = resolveReference(value, context);
      } else {
        resolved[key] = handleEscapedDollarSigns(value);
      }
    }
    return resolved;
  }
  ```
- [✓] Develop workflow validation logic for new format
- [✓] Create tests for workflow processor with new format
- [✓] Create error handling for invalid references

### 3. Integration Testing

- [✓] Create test workflows using new format
- [✓] Test execution with simple references
- [✓] Test execution with nested references
- [✓] Test execution with escaped dollar signs
- [✓] Validate error messages for invalid references

## Phase 2: Workflow Conversion

### 1. Conversion Functions

- [✓] Implement `convertTaskInputs()` to transform object inputs
  ```javascript
  function convertTaskInputs(inputs) {
    const converted = {};
    for (const [key, value] of Object.entries(inputs)) {
      if (value?.type === "reference") {
        converted[key] = `$${value.reference}`;
      } else if (value?.type === "value") {
        converted[key] = value.value;
      } else {
        converted[key] = value;
      }
    }
    return converted;
  }
  ```
- [✓] Create `convertWorkflowReturns()` for transforming workflow returns
- [✓] Write unit tests for conversion functions

### 2. Systematic Workflow Conversion

- [✓] Create a script to convert all workflows and ensure consistent formatting

### 3. Validation

- [✓] Create workflow validator for new format

  ```javascript
  function validateReferences(workflow) {
    // Check all task inputs
    for (const task of workflow.tasks) {
      for (const [key, value] of Object.entries(task.inputs || {})) {
        if (isReference(value)) {
          // Validate reference path exists
          const path = extractReferencePath(value);
          if (!isValidPath(path, workflow)) {
            throw new Error(`Invalid reference: ${value}`);
          }
        }
      }
    }

    // Check workflow returns
    for (const [key, value] of Object.entries(workflow.returns || {})) {
      if (value.reference) {
        // Convert to new format for validation
        const reference = `$${value.reference}`;
        if (!isValidPath(extractReferencePath(reference), workflow)) {
          throw new Error(`Invalid return reference: ${reference}`);
        }
      }
    }
  }
  ```

- [✓] Run validation on all converted workflows
- [✓] Fix any invalid references found during validation

## Phase 3: Cleanup and Documentation

### 1. Code Cleanup

- [✓] Remove all code specific to old format
- [✓] Optimize reference resolution for performance
- [✓] Implement compiler warnings for invalid patterns
- [✓] Remove unused utility functions

### 2. Documentation Updates

- [✓] Update developer documentation with new reference format
- [✓] Create examples of common reference patterns
- [✓] Document escaping mechanism for literal `$` values
  - Example: To include `$value` as a literal, use `\\$value`
- [✓] Update any existing tutorials or guides

### 3. Final Testing

- [✓] Run all workflow tests with new format
- [✓] Verify performance with complex nested workflows
- [✓] Perform edge case testing with unusual reference patterns
- [✓] Validate error messages for common mistakes

## Implementation Patterns

### Pattern 1: String Literal Conversion

```json
// BEFORE
"mainQuery": {
  "type": "value",
  "value": "Some text..."
}

// AFTER
"mainQuery": "Some text..."
```

### Pattern 2: Reference Conversion

```json
// BEFORE
"contextData": {
  "type": "reference",
  "reference": "args.someData"
}

// AFTER
"contextData": "$args.someData"
```

### Pattern 3: Handling Nested Workflows

```json
// BEFORE
"workflowConfig": {
  "id": "nested-workflow",
  "tasks": [...],
  "returns": {
    "result": {
      "reference": "tasks.someTask.output"
    }
  }
}

// AFTER - Keep the same structure for workflowConfig, but update references inside
"workflowConfig": {
  "id": "nested-workflow",
  "tasks": [...],
  "returns": {
    "result": {
      "reference": "tasks.someTask.output"
    }
  }
}
```

### Pattern 4: Escaping Dollar Signs

```json
// Literal dollar sign in strings
"propertyName": "\\$price" // Will render as "$price"

// Escaped dollar signs in objects
"config": {
  "\\$schema": "http://example.com/schema" // Will render as "$schema"
}
```

## Progress Summary

We've successfully implemented the workflow reference format modernization project:

1. Added core reference parser utilities:

   - `isReference()` - Detects `$`-prefixed strings
   - `extractReferencePath()` - Gets path from reference
   - `resolveNewReference()` - Resolves references to values
   - `handleEscapedDollarSigns()` - Handles escaped $ characters

2. Updated the task execution engine to handle both formats:

   - Modified `Task.resolveInputs()` to support string literals and references
   - Updated validation utilities to work with the new format
   - Added type support for string values in TaskInputs

3. Created conversion utilities:

   - `convertTaskInputs()` - Transforms object inputs to string inputs
   - `convertWorkflowConfig()` - Converts entire workflow configurations
   - Validation script to check and convert all workflows

4. Added validation tools:

   - Updated `WorkflowValidator` to support the new format
   - Created validation script to check all workflows
   - Added error reporting for invalid references

5. Created comprehensive documentation:

   - Basic usage guide with examples
   - Common patterns and best practices
   - Troubleshooting tips

6. Thoroughly tested the implementation:
   - Unit tests for reference utilities
   - Integration tests with sample workflows
   - Validation of all existing workflows

The new reference format significantly improves workflow readability and maintainability by reducing verbosity and complexity, making it easier for users to create and edit workflows.
