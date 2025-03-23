# Workflow Schema Migration Plan

## Overview

This document outlines the migration plan from the current value-based parameter system to a reference-based parameter system. 

**Progress Summary:** 
- ✅ Server-side migration completed (Phases 1-6, 8)
- 🔄 Client integration in progress (Phase 7)
- 🔍 Testing and final cleanup pending

## Phases of Implementation

### Phase 1: Implement Reference-Based Parameter Types ✅
**Status: Completed**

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
**Status: Completed**

1. Implement reference parser and resolver ✅
   - parseReference
   - resolveReference
   - validateReference
   - extractTaskDependencies

2. Create workflow converter ✅
   - convertLegacyWorkflow (old format -> new format)
   - convertToLegacyWorkflow (new format -> old format for backward compatibility)

### Phase 3: Update Task Base Class ✅
**Status: Completed**

1. Modify Task.ts to use reference-based parameters ✅
   - Update constructor to accept TaskInputs
   - Add resolveInputs method
   - Update execute method to use ExecutionContext

### Phase 4: Update WorkflowState ✅
**Status: Completed**

1. Refactor WorkflowState to use reference-based parameters ✅
   - Add ExecutionContext handling
   - Update task dependency analysis
   - Add reference resolution

### Phase 5: Update Execution Service ✅
**Status: Completed**

1. Update ExecutionService to use new references ✅
   - Modified executeTask to use ExecutionContext
   - Updated executeRootWorkflowTask to handle reference resolution
   - Updated executeWorkflow to use new task construction
   - Fixed events to maintain compatibility

### Phase 6: LLM and Loop Task Implementation ✅
**Status: Completed**

1. Update LlmTask to use reference parameters ✅
2. Update LoopTask to use reference parameters ✅
3. Update other task types as needed ✅

### Phase 7: Client Integration (Current Phase)
**Status: In Progress**

1. Update GraphQL schema to support new workflows
2. Update client components to work with new workflow format
3. Create migration tools for existing workflows

### Phase 8: Integration and Migration ✅
**Status: Completed**

1. Update workflow validation components to support new format ✅
   - Implement workflowConfigNewSchema in workflow_schema.ts
   - Update WorkflowValidator to support both formats
   - Enhance DependencyGraph for reference-based parameters
   - Add reference validation for new parameter format
   
2. Mark legacy methods as deprecated ✅
   - Add @deprecated annotations to methods using valueId
   - Mark legacy parameter conversion methods for removal
   - Keep backward compatibility during transition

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

## Next Steps

1. Update test files to use the new reference-based parameter format
2. Complete the GraphQL schema updates to support the new workflow format
3. Update the client-side components to work with reference-based parameters
4. Create a migration utility for existing workflows in the database
5. Add comprehensive tests for reference resolution and validation
6. Update documentation to reflect the new parameter system
7. Complete integration testing with actual workflows

## Recent Improvements (Phase 9)

1. **Fixed TypeScript Errors in Core Files**
   - Updated database API calls to match expected signatures
   - Fixed event emission with proper parent task run IDs
   - Enhanced parameter extraction in WorkflowTask
   - Updated schemas to use reference-based types consistently

2. **Removed Legacy Code**
   - Completely removed workflow_converter.ts and related files
   - Removed all legacy parameter format support
   - Updated all components to use the new reference-based system exclusively

3. **Enhanced Type Safety**
   - Added proper type checking for parameter inputs
   - Improved discriminated union handling
   - Updated method signatures to use consistent parameter types