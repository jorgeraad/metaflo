# Workflow Schema Migration Plan

## Overview

This document outlines the migration plan from the current value-based parameter system to a reference-based parameter system. 

## Phases of Implementation

### Phase 1: Implement Reference-Based Parameter Types ✅

1. Create new types in shared/types.ts ✅
   - ParameterReference
   - ParameterValue
   - ParameterInput (union type)
   - TaskInputs
   - ReturnMapping
   - ArgumentDefinition

2. Update/Create shared/types_new.ts with new workflow schema ✅
   - TaskConfigNew
   - WorkflowConfigNew
   - WorkflowNew

### Phase 2: Create Core Utilities ✅

1. Implement reference parser and resolver ✅
   - parseReference
   - resolveReference
   - validateReference
   - extractTaskDependencies

2. Create workflow converter ✅
   - convertLegacyWorkflow (old format -> new format)
   - convertToLegacyWorkflow (new format -> old format for backward compatibility)

### Phase 3: Update Task Base Class ✅

1. Modify Task.ts to use reference-based parameters ✅
   - Update constructor to accept TaskInputs
   - Add resolveInputs method
   - Update execute method to use ExecutionContext

### Phase 4: Update WorkflowState ✅

1. Refactor WorkflowState to use reference-based parameters ✅
   - Add ExecutionContext handling
   - Update task dependency analysis
   - Add reference resolution

### Phase 5: Update Execution Service (Current Phase) ✅

1. Update ExecutionService to use new references ✅
   - Modified executeTask to use ExecutionContext
   - Updated executeRootWorkflowTask to handle reference resolution
   - Updated executeWorkflow to use new task construction
   - Fixed events to maintain compatibility

### Phase 6: LLM and Loop Task Implementation ✅

1. Update LlmTask to use reference parameters ✅
2. Update LoopTask to use reference parameters ✅
3. Update other task types as needed ✅

### Phase 7: Client Integration

1. Update GraphQL schema to support new workflows
2. Update client components to work with new workflow format
3. Create migration tools for existing workflows

## Benefits of the New System

1. **Explicit data flow**: References make it clear where data comes from and where it goes
2. **Simplified debugging**: Following references is easier than tracing value IDs
3. **Better composability**: Tasks can reference outputs from any earlier task by name
4. **Removal of redundant mappings**: No need for separate parameter mappings

## Implementation Notes

- All references use dot notation (e.g., "args.query", "tasks.searchTask.results")
- ExecutionContext contains all workflow args and task outputs for resolution
- The converter utilities maintain backward compatibility during transition
- Task dependencies are derived automatically from reference strings