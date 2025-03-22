# Client-Side Changes for Workflow Reference Format Migration

## Overview

We've completed the client-side updates to support the new workflow reference format, which replaces the verbose object-based parameter approach with a more concise format using direct values and `$` prefix for references.

## Changes Implemented

### 1. Updated Utility Functions (workflowUtils.ts)

- Added new reference handling utilities:

  - `isReference()` - Detects references with `$` prefix
  - `extractReferencePath()` - Extracts path from `$` prefixed references
  - `isValidReferenceWithPrefix()` - Validates reference format with `$` prefix
  - `handleEscapedDollarSigns()` - Handles escaped dollar signs in literals
  - `convertTaskInputs()` - Converts parameters from old to new format
  - `convertWorkflowConfig()` - Converts entire workflow configurations

- Modified existing functions:
  - Updated `createArgReference()` to use `$` prefix
  - Updated `createTaskOutputReference()` to use `$` prefix

### 2. Updated Editor Components

- ParameterEditor.tsx:

  - Changed to work with direct values and string references
  - Added detection of reference type based on `$` prefix
  - Improved UI with clearer labels about the new format
  - Modified input handling to maintain the `$` prefix

- TaskConfig.tsx:
  - Added automatic conversion of old format to new format
  - Updated parameter handling to work with direct values
  - Added helpful info about the new reference format
  - Fixed React Hook linting issues

### 3. Updated Validation Logic (formUtils.ts)

- Modified `validateWorkflowConfig()` to handle the new reference format:
  - Removed validation for old parameter structure
  - Added validation for references with `$` prefix
  - Improved error messages for invalid references

### 4. Documentation

- Created a comprehensive migration guide:
  - Examples of old vs. new format
  - Steps to update custom code
  - Guidance on handling escaped dollar signs
  - Testing recommendations

## Future Considerations

1. **GraphQL Schema Updates**

   - The client still uses the old GraphQL types for parameters
   - Server continues to handle both formats during transition
   - Full GraphQL schema update may be needed in the future

2. **Legacy Support**

   - Both formats are supported for backward compatibility
   - Long-term plan is to phase out old format entirely

3. **UI Improvements**
   - Enhanced editor for reference inputs could be added
   - Visual indicator for references vs. literals

## Testing Performed

- Verified that editing workflows through the UI works correctly
- Confirmed that direct values and references with `$` prefix are properly handled
- Tested automatic conversion from old format to new format
- Validated error handling for invalid references

The client now fully supports the new reference format, providing a more concise and readable way to define workflow parameters.
