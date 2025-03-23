# Client-Side Updates for Workflow Schema Migration

## Overview

This document outlines the client-side updates implemented to support the migration from a value-based parameter system to a reference-based parameter system in the Metaflo workflow engine.

## Changes Made

1. **Added Parameter Utilities**
   - Created `workflowUtils.ts` with helper functions for working with the new parameter format
   - Added functions to create value and reference parameters in the correct structure
   - Added utility functions for creating and validating references

2. **Updated UI Components**
   - Updated `TaskConfig.tsx` component to handle reference-based parameters
   - Created `ParameterEditor.tsx` for editing workflow parameters in the new format
   - Enhanced form validation to check for proper parameter structure

3. **Updated Pages**
   - Modified `CreateWorkflowPage.tsx` to create workflows with the new parameter format
   - Updated `EditWorkflowPage.tsx` to validate and save workflows using the new format
   - Completely rewrote `RunWorkflowPage.tsx` to work with the new argument structure

4. **Updated Services**
   - Modified `workflowService.ts` to accept and process the new parameter format
   - Updated the runWorkflow method to take direct input objects instead of Value arrays

5. **Added Validation**
   - Added `validateWorkflowConfig()` to validate configurations against the new reference-based schema
   - Implemented client-side verification before saving workflows
   - Added error messaging for incorrect parameter formats

## Client Data Flow

The client-side data flow has been updated to work with the new parameter system:

1. **Creating Parameters**
   - Parameters are now created as discriminated unions with a `type` field
   - Value parameters: `{ type: 'value', value: any }`
   - Reference parameters: `{ type: 'reference', reference: string }`

2. **Workflow Arguments**
   - The `args` field in workflows now uses object structure instead of arrays
   - Each argument has a description field: `{ description: string }`

3. **Task Inputs**
   - Task inputs are now stored as an object mapping parameter names to parameter inputs
   - Each input is either a value parameter or a reference parameter

4. **Running Workflows**
   - Workflow inputs are passed as direct key-value pairs: `{ argName: value }`
   - No more array-based parameter passing or Value objects

## Benefits

1. **Improved Type Safety**
   - Better TypeScript typing with discriminated unions
   - More explicit parameter handling

2. **Simplified API**
   - Direct object passing instead of array-based parameters
   - Cleaner JSON structure in the UI

3. **Better Developer Experience**
   - More intuitive parameter creation
   - Easier validation and error handling

## Next Steps

1. **Enhanced UI Components**
   - Create a visual editor for the task parameters using the new reference-based format
   - Add auto-completion for references based on available values

2. **Reference Visualization**
   - Implement a graph visualization of workflow task dependencies
   - Highlight reference chains in the UI

3. **Improved Validation**
   - Add more robust client-side validation for workflow configurations
   - Validate references against available values at edit time

4. **Migration Tools**
   - Create a UI for migrating old workflows to the new format
   - Add validation to detect and repair workflows using the old format