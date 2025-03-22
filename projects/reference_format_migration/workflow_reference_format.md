# Workflow Reference Format Guide

## Overview

Workflows in our system use a reference format to access values from previous tasks or input arguments. This guide explains the new concise reference format and provides examples of common patterns.

## New Reference Format

The new reference format uses a simple `$` prefix to indicate references, making workflows more readable and easier to write.

### Syntax

- **Direct Values**: Any string, number, boolean, or object without a `$` prefix is treated as a literal value
- **References**: Strings with a `$` prefix are treated as references to other values
- **Escaped Dollar Signs**: To include a literal `$` character in a string, use the escape sequence `\$`

## Reference Patterns

### Referencing Input Arguments

To reference a workflow argument, use the format `$args.argumentName`:

```json
{
  "id": "example-workflow",
  "args": {
    "query": {
      "description": "Search query"
    }
  },
  "tasks": [
    {
      "id": "search-task",
      "type": "SEARCH",
      "inputs": {
        "searchQuery": "$args.query"
      }
    }
  ]
}
```

### Referencing Task Outputs

To reference an output from a previous task, use the format `$tasks.taskId.outputName`:

```json
{
  "id": "example-workflow",
  "tasks": [
    {
      "id": "search-task",
      "type": "SEARCH",
      "inputs": {
        "searchQuery": "keyword"
      }
    },
    {
      "id": "summary-task",
      "type": "LLM",
      "inputs": {
        "mainQuery": "Summarize these results:",
        "searchResults": "$tasks.search-task.searchResults"
      }
    }
  ]
}
```

### Using Literal Values

Direct values are provided without any special syntax:

```json
"inputs": {
  "mainQuery": "This is a literal string",
  "limit": 5,
  "enableCache": true
}
```

### Using Dollar Signs in Literals

To include a dollar sign in a literal string, escape it with a backslash:

```json
"inputs": {
  "pricingText": "The price is \\$10.99"
}
```

## Common Patterns

### Mixed References and Literals

You can mix references and literal values:

```json
"inputs": {
  "mainQuery": "Process this query: $args.userQuery",
  "searchResults": "$tasks.search.results"
}
```

### Nested Task References

References can point to nested properties in task outputs:

```json
"inputs": {
  "data": "$tasks.previous.output.items.0.data"
}
```

## Conversion from Old Format

The old format used object-based references:

```json
// OLD FORMAT
"inputs": {
  "mainQuery": {
    "type": "value",
    "value": "Some literal text..."
  },
  "contextData": {
    "type": "reference",
    "reference": "args.someData"
  }
}

// NEW FORMAT
"inputs": {
  "mainQuery": "Some literal text...",
  "contextData": "$args.someData"
}
```

## Best Practices

1. **Use descriptive parameter names** that explain the purpose of the value
2. **Keep references short and focused** to improve readability
3. **Use direct values** for simple strings, numbers, and booleans
4. **Document complex references** with comments in your workflow JSON
5. **Validate your workflows** to ensure all references are valid

## Tools and Utilities

The system includes several utility functions for working with references:

- `isReference(value)`: Checks if a value is a reference (starts with `$`)
- `extractReferencePath(reference)`: Extracts the path from a reference string
- `handleEscapedDollarSigns(value)`: Converts escaped dollar signs in strings

## Troubleshooting

Common issues:

1. **Missing `$` prefix**: References without a `$` prefix are treated as literal strings
2. **Invalid references**: Ensure the task or argument you're referencing exists
3. **Unescaped dollar signs**: Use `\$` to include a literal `$` in strings

If you encounter issues, run the validation script to check your workflows:

```
npm run validate-workflows
```
