# Reference-Based Parameter System

## Overview

Metaflo has transitioned from a value-based parameter system with global identifiers to a reference-based approach with explicit scoping and direct parameter references. This document explains how to use the new parameter system.

## Key Benefits

1. **Explicit Data Flow**: Clear visualization of how data flows through workflows
2. **Self-Documenting**: Parameter references show exactly where data comes from
3. **Better Validation**: Can validate references during workflow definition
4. **Improved Modularity**: Treats workflows like functions with clear contracts
5. **Enhanced Testability**: Easier to test individual components
6. **Better Debugging**: Direct references make tracing data flow straightforward
7. **Simpler Mental Model**: Aligns with common programming concepts

## Reference Syntax

The new parameter system uses dot notation to access workflow parameters and task outputs:

* `args.paramName` - Access workflow input parameters
* `tasks.taskId.outputName` - Access task output parameters

## Parameter Types

The system supports two types of parameters:

1. **Value Parameters**:
   ```json
   { 
     "type": "value",
     "value": "static value" 
   }
   ```

2. **Reference Parameters**:
   ```json
   { 
     "type": "reference",
     "reference": "args.document" 
   }
   ```

## Workflow Structure

```typescript
interface WorkflowConfigNew {
  id: string;
  args: Record<string, ArgumentDefinition>;  // Input parameters
  tasks: TaskConfigNew[];                    // Task definitions
  returns: Record<string, ReturnMapping>;    // Output mappings
}

interface ArgumentDefinition {
  description: string;
}

interface TaskConfigNew {
  id: string;
  type: TaskType;
  inputs: TaskInputs;
}

interface TaskInputs {
  [parameterName: string]: ParameterReference | ParameterValue;
}

interface ReturnMapping {
  description: string;
  reference: string;
}
```

## Example Workflows

### Example 1: Simple Search and Summarize

```json
{
  "id": "simpleWorkflow",
  "args": {
    "query": {
      "description": "Search query to process"
    }
  },
  "tasks": [
    {
      "id": "search",
      "type": "SEARCH",
      "inputs": {
        "query": {
          "type": "reference",
          "reference": "args.query"
        },
        "limit": {
          "type": "value",
          "value": 5
        }
      }
    },
    {
      "id": "summarize",
      "type": "LLM",
      "inputs": {
        "content": {
          "type": "reference",
          "reference": "tasks.search.results"
        },
        "mainQuery": {
          "type": "value",
          "value": "Summarize these search results:"
        }
      }
    }
  ],
  "returns": {
    "summary": {
      "description": "Summary of the search results",
      "reference": "tasks.summarize.generatedContent"
    }
  }
}
```

### Example 2: Nested Workflow

```json
{
  "id": "parentWorkflow",
  "args": {
    "topic": {
      "description": "Topic to research"
    }
  },
  "tasks": [
    {
      "id": "research",
      "type": "WORKFLOW",
      "inputs": {
        "workflow": {
          "type": "value",
          "value": {
            "config": {
              "id": "researchWorkflow",
              "args": {
                "query": {
                  "description": "Search query"
                }
              },
              "tasks": [
                {
                  "id": "search",
                  "type": "SEARCH",
                  "inputs": {
                    "query": {
                      "type": "reference",
                      "reference": "args.query"
                    }
                  }
                }
              ],
              "returns": {
                "results": {
                  "description": "Search results",
                  "reference": "tasks.search.results"
                }
              }
            },
            "inputs": {
              "query": {
                "type": "reference",
                "reference": "args.topic"
              }
            }
          }
        }
      }
    },
    {
      "id": "analyze",
      "type": "LLM",
      "inputs": {
        "content": {
          "type": "reference",
          "reference": "tasks.research.results"
        },
        "mainQuery": {
          "type": "value",
          "value": "Analyze these research results:"
        }
      }
    }
  ],
  "returns": {
    "analysis": {
      "description": "Analysis of research results",
      "reference": "tasks.analyze.generatedContent"
    }
  }
}
```

## Migration from Value-Based Parameters

If you have existing workflows using the value-based parameter system, you can convert them to the new reference-based system using our conversion utility:

1. **GraphQL API**: Use the `convertToNewFormat` mutation to convert a workflow:
   ```graphql
   mutation ConvertWorkflow($id: ID!) {
     convertToNewFormat(id: $id) {
       id
       name
       workflowConfig {
         id
         args
         tasks {
           id
           type
           inputs
         }
         returns
       }
     }
   }
   ```

2. **Programmatic Conversion**: Use the `convertLegacyWorkflow` function:
   ```typescript
   import { convertLegacyWorkflow } from '../workflows/workflow_converter';
   
   const newWorkflow = convertLegacyWorkflow(legacyWorkflow);
   ```

## Best Practices

1. **Make References Explicit**: Use clear references to show data flow
2. **Use Descriptive Argument Names**: Name arguments based on their content, not their usage
3. **Validate References**: Ensure all references are valid before executing workflows
4. **Document Returns**: Use descriptive names and comments for workflow returns
5. **Be Specific with Task Outputs**: Reference specific output fields when possible
6. **Static Values**: Use value parameters for literals and constants
7. **Test Data Flow**: Validate data flows correctly between tasks

## Reference Validation Rules

References must follow these validation rules:

1. References must start with either `args.` or `tasks.`
2. Task references must point to a task that exists in the workflow
3. Task references cannot create circular dependencies
4. Task references cannot reference the task itself (self-reference)
5. Return references must reference task outputs, not workflow arguments
6. References must use dot notation with valid identifiers