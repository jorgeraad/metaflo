# Workflow Task

The Workflow Task allows you to execute a nested workflow as a task within a parent workflow. This enables powerful composition of workflows and reusability of workflow patterns.

## Features

- Execute a workflow as a task within another workflow
- Pass inputs from the parent workflow to the nested workflow
- Return outputs from the nested workflow to the parent workflow
- Hierarchical execution and monitoring of nested workflows

## Usage Example

Here's an example of how to use the Workflow Task in a workflow configuration:

```json
{
  "id": "parent-workflow",
  "inputs": [
    {
      "valueId": "parent-input",
      "parameterName": "userQuery",
      "description": "The user's query"
    }
  ],
  "outputs": [
    {
      "valueId": "final-output",
      "parameterName": "finalResult",
      "description": "The final result"
    }
  ],
  "tasks": [
    {
      "id": "some-preprocessing-task",
      "type": "LLM",
      "inputs": [
        {
          "valueId": "parent-input",
          "parameterName": "mainQuery",
          "description": "The user's query for preprocessing"
        }
      ],
      "outputs": [
        {
          "valueId": "preprocessed-input",
          "parameterName": "generatedContent",
          "description": "Preprocessed query"
        }
      ]
    },
    {
      "id": "nested-workflow-task",
      "type": "WORKFLOW",
      "inputs": [
        {
          "valueId": "nested-workflow-config",
          "parameterName": "workflowConfig",
          "description": "The configuration for the nested workflow",
          "value": {
            "id": "nested-workflow",
            "inputs": [
              {
                "valueId": "nested-input",
                "parameterName": "searchQuery",
                "description": "The search query"
              }
            ],
            "outputs": [
              {
                "valueId": "nested-output",
                "parameterName": "searchResult",
                "description": "The search result"
              }
            ],
            "tasks": [
              {
                "id": "search-task",
                "type": "SEARCH",
                "inputs": [
                  {
                    "valueId": "nested-input",
                    "parameterName": "searchQuery",
                    "description": "The search query"
                  }
                ],
                "outputs": [
                  {
                    "valueId": "nested-output",
                    "parameterName": "searchResult",
                    "description": "The search result"
                  }
                ]
              }
            ]
          }
        },
        {
          "valueId": "nested-workflow-inputs",
          "parameterName": "inputs",
          "description": "The inputs for the nested workflow",
          "value": [
            {
              "metadata": {
                "id": "nested-input",
                "description": "The search query"
              },
              "value": {
                "valueId": "preprocessed-input"
              }
            }
          ]
        }
      ],
      "outputs": [
        {
          "valueId": "nested-workflow-outputs",
          "parameterName": "outputs",
          "description": "The outputs from the nested workflow"
        }
      ]
    },
    {
      "id": "final-processing-task",
      "type": "LLM",
      "inputs": [
        {
          "valueId": "preprocessed-input",
          "parameterName": "mainQuery",
          "description": "The preprocessed query"
        },
        {
          "valueId": "nested-workflow-outputs",
          "parameterName": "searchResults",
          "description": "Results from the nested workflow"
        }
      ],
      "outputs": [
        {
          "valueId": "final-output",
          "parameterName": "generatedContent",
          "description": "The final processed result"
        }
      ]
    }
  ]
}
```

## Benefits of Nested Workflows

1. **Reusability**: Create workflow components that can be reused across different applications
2. **Modularity**: Break down complex workflows into smaller, manageable pieces
3. **Testing**: Test individual workflow components in isolation
4. **Maintainability**: Update nested workflows without changing parent workflows
5. **Scalability**: Compose complex workflows from simpler building blocks

## Implementation Details

The `WorkflowTask` is implemented as a standard task type that:

1. Takes a workflow configuration and inputs as parameters
2. Creates a new `WorkflowEngine` instance for the nested workflow
3. Executes the nested workflow with the provided inputs
4. Returns the outputs from the nested workflow

This enables hierarchical workflow execution and allows for complex workflow patterns including loops, conditionals, and sequential/parallel processing.
