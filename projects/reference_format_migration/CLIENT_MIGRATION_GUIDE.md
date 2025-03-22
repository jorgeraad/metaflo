# Client Migration Guide: Workflow Reference Format Update

## Overview

This guide explains how to update client-side code to work with the new workflow reference format. The server has been migrated from the verbose object-based approach for specifying values and references to a more streamlined format using direct values and `$` prefix for references.

## Key Changes

### Before:

```json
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
```

### After:

```json
"inputs": {
  "mainQuery": "Some literal text...",
  "contextData": "$args.someData"
}
```

## Client Component Updates

The following client components have been updated to support the new format:

1. **workflowUtils.ts**

   - Added new utility functions:
     - `isReference(value)` - Detects if a value is a reference (string with $ prefix)
     - `extractReferencePath(reference)` - Gets the path without the $ prefix
     - `isValidReferenceWithPrefix(reference)` - Validates a reference with $ prefix
     - `handleEscapedDollarSigns(value)` - Handles escaped $ characters
     - `convertTaskInputs(inputs)` - Converts from old format to new format
     - `convertWorkflowConfig(config)` - Converts an entire workflow configuration
   - Updated existing functions:
     - `createArgReference()` - Now adds $ prefix to references
     - `createTaskOutputReference()` - Now adds $ prefix to references

2. **ParameterEditor.tsx**

   - Updated to handle the new reference format
   - Now works with direct string values and references with $ prefix
   - Shows more helpful information about the reference format

3. **TaskConfig.tsx**

   - Added automatic conversion from old format to new format
   - Updated to support direct values instead of nested value objects
   - Added informational text about the new reference format

4. **formUtils.ts**
   - Updated `validateWorkflowConfig()` to validate the new reference format
   - Now checks for properly formatted references with $ prefix

## Migration Steps for Custom Code

If you've built custom components or utilities that work with workflow configurations, follow these steps to migrate them to the new format:

1. **Update Parameter Handling**

   - Replace object parameters with direct values or $ prefixed strings

   ```typescript
   // Old format
   const param = {
     type: "reference",
     reference: "args.input",
   };

   // New format
   const param = "$args.input";
   ```

2. **Update Reference Detection**

   - Use the `isReference()` function to detect references

   ```typescript
   // Old way
   if (param.type === 'reference') { ... }

   // New way
   if (isReference(param)) { ... }
   ```

3. **Update Reference Extraction**

   - Use `extractReferencePath()` to get the path from a reference

   ```typescript
   // Old way
   const path = param.reference;

   // New way
   const path = extractReferencePath(param);
   ```

4. **Convert Existing Workflows**

   - Use the `convertWorkflowConfig()` utility to convert workflow configurations

   ```typescript
   const newConfig = convertWorkflowConfig(oldConfig);
   ```

## Escaping Dollar Signs

To include a literal `$` character in a string value, use the escape sequence `\$`:

```json
"inputs": {
  "price": "The cost is \\$10.99"
}
```

This will be rendered as "The cost is $10.99".

## Working with Legacy Code

During the transition period, the server will support both formats, but we recommend migrating to the new format as soon as possible. Use the conversion utilities provided in `workflowUtils.ts` to help with the migration.

## Testing Your Changes

1. Test that references are correctly created with the $ prefix
2. Verify that direct values work as expected
3. Check that escaped dollar signs are properly handled
4. Ensure that workflow validation correctly identifies invalid references

## Need Help?

If you encounter any issues during the migration, please consult the implementation plan or reach out to the development team for assistance.
