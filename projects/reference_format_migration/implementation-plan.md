# Implementation Plan: Workflow Reference Format Modernization

## 1. Current Implementation Analysis

### Current Format

The existing system uses a verbose object-based approach for specifying values and references:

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

### Limitations

- Verbose syntax adds unnecessary complexity
- Extra nesting makes workflows harder to read and write
- Requires parsing logic to distinguish between literal values and references
- Increases file size and reduces readability
- Makes template creation and editing more error-prone

## 2. Target Architecture

### New Format

The target format uses direct values for literals and `$` prefix for references:

```json
"inputs": {
  "mainQuery": "Some literal text...",
  "contextData": "$args.someData"
}
```

### Implementation Components

1. **Parser Updates**: Create new reference resolution logic
2. **Execution Engine**: Implement value retrieval for new format
3. **Workflow Files**: Convert all existing workflows
4. **Documentation**: Update to reflect new syntax

### Code Examples

#### New Reference Resolution (Pseudocode)

```javascript
function resolveInput(input) {
  if (typeof input === "string") {
    if (input.startsWith("$")) {
      return getValueByPath(input.substring(1));
    } else {
      // Handle escaped dollar signs (\\$ -> $)
      return input.replace(/\\\\\\$/g, "$");
    }
  }
  return input;
}
```

## 3. Implementation Strategy

### Phase 1: Core Engine Development (Estimated: 3-5 days)

- Create reference resolution function for new format
- Implement escape handling for literal dollar signs
- Write comprehensive tests for reference resolution
- Develop core task execution logic

### Phase 2: Workflow Conversion (Estimated: 2-3 days)

- Systematically convert all workflow files
- Add validation for new format
- Test all converted workflows

### Phase 3: Cleanup and Documentation (Estimated: 2 days)

- Remove old format support code
- Update documentation and examples
- Optimize reference resolution performance
- Finalize testing infrastructure

## 4. Risk Assessment and Mitigation

| Risk                             | Impact | Probability | Mitigation                                             |
| -------------------------------- | ------ | ----------- | ------------------------------------------------------ |
| Reference resolution bugs        | High   | Medium      | Comprehensive test coverage for parser logic           |
| Missing references in conversion | High   | Medium      | Automated validation of all workflows after conversion |
| Performance regression           | Medium | Low         | Performance testing before/after implementation        |
| Documentation confusion          | Medium | Medium      | Clear documentation with examples                      |
| Escape sequence errors           | Medium | Medium      | Dedicated tests for escape sequence handling           |
