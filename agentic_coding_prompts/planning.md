# Effective Prompt for Software Architecture Planning

Use the following prompt template when asking an AI assistant to help with planning significant architectural changes to your codebase:

```
I need to implement [DESCRIBE ARCHITECTURAL CHANGE] in my codebase. Please help me by:

1. Creating a comprehensive implementation plan that includes:
   - Analysis of the current implementation and its limitations
   - Description of the target architecture with concrete code examples
   - Incremental implementation strategy with parallel development paths
   - Step-by-step phases with estimated timelines for each
   - Testing focus for each implementation phase
   - Risk assessment and mitigation strategies

2. Break this down into an extremely detailed to-do list with:
   - Fine-grained tasks grouped into logical phases
   - Specific code snippets showing implementation patterns
   - Tasks ordered to maintain a working system at all times
   - Clear dependencies between tasks

3. Keep in mind these practical considerations:
   - My codebase has [DESCRIBE CONSTRAINTS/REQUIREMENTS]
   - Focus on [PRIORITY: e.g., "simplicity over backwards compatibility"]
   - Each task should be small enough to be completed in a single focused session
   - Include test cases and validation steps at each phase

Please provide both a high-level implementation plan document and a separate granular to-do list document with actionable steps that could be followed by a developer or LLM assistant.
```

## Example Application

When applied to a schema migration:

"I need to implement a workflow parameter system redesign in my codebase, migrating from a value-based approach with global identifiers to a reference-based approach with explicit scoping and direct parameter references. Please help me by creating a comprehensive implementation plan and breaking it down into an extremely detailed to-do list with concrete code examples. Keep in mind that this code is being built by me right now without users, so you don't have to worry about backwards compatibility - focus on simplicity and making incremental changes to avoid being in a state where everything is broken and we don't know where to fix."

## Benefits of This Approach

This structured prompt results in:

1. **Actionable plans**: Concrete, executable tasks rather than abstract suggestions
2. **Incremental implementation**: Changes that can be made gradually while maintaining a working system
3. **Risk mitigation**: Early identification of potential issues and strategies to address them
4. **Clear testing guidance**: Specific focus areas for validation at each phase
5. **Realistic timelines**: Pragmatic scheduling that accounts for complexity

By being specific about both the high-level architecture and granular implementation details, you get planning documents that bridge theory and practice, making complex changes more manageable.