# Building a TypeScript-Based AI Workflow Engine

## 1. Introduction

In the rapidly evolving landscape of Artificial Intelligence, the demand for sophisticated, AI-driven applications is surging. Developers are increasingly tasked with creating complex workflows that orchestrate Large Language Models (LLMs), search engines, and other AI services. However, building and managing these workflows can be challenging, often involving intricate dependencies, data transformations, and error handling. Existing solutions may lack the flexibility, type safety, and developer experience needed for efficient and robust AI application development.

This blog post delves into the construction of a TypeScript-based AI workflow engine designed to address these challenges. We'll explore the technical intricacies of building a system that not only orchestrates LLM and search tasks but also emphasizes flexibility, scalability, and developer-friendliness through TypeScript's powerful type system and modern architectural patterns. We will cover the core architecture, workflow definition and validation, REST API exposure, practical examples, technical challenges overcome, and potential future enhancements.

## 2. Core Architecture: Designing for Flexibility and Scalability

### 2.1. Separation of Concerns: Tasks, Workflows, and Workflow Factory

To build a maintainable and scalable system, we adopted a clear separation of concerns, organizing our engine into three primary components: **Tasks**, **Workflows**, and the **Workflow Factory**.

**Tasks** are the fundamental building blocks, representing reusable and independent units of work. In our context, these include `LlmTask` for interacting with Language Models and `SearchTask` for executing search queries. Each task is designed to be self-contained, defining its inputs, outputs, and execution logic.

```typescript
interface TaskInputs {
  [parameterName: string]: Value;
}

interface TaskOutputs {
  [parameterName: string]: Value;
}

abstract class Task<TInputs extends TaskInputs = TaskInputs, TOutputs extends TaskOutputs = TaskOutputs> {
  abstract run(inputs: TInputs): Promise<TOutputs>;
  // ...
}

class LlmTask extends Task<LlmTaskInputs, LlmTaskOutputs> {
  async run(inputs: LlmTaskInputs): Promise<LlmTaskOutputs> {
    // ... LLM interaction logic ...
  }
}

class SearchTask extends Task<SearchTaskInputs, SearchTaskOutputs> {
  async run(inputs: SearchTaskInputs): Promise<SearchTaskOutputs> {
    // ... Search engine logic ...
  }
}
```

**Workflows** act as orchestrators, responsible for connecting and sequencing tasks to achieve a higher-level objective. A workflow defines the flow of data between tasks and manages task dependencies. This design allows for complex AI processes to be broken down into manageable, composable units.

```typescript
class Workflow<TWorkflowInputs extends Value[] = Value[], TWorkflowOutputs extends Value[] = Value[]> {
  constructor(
    readonly inputMappings: ParameterMapping[],
    readonly outputMappings: ParameterMapping[],
    readonly tasks: Task<any, any>[]
  ) { }

  async evaluate(inputs: TWorkflowInputs): Promise<TWorkflowOutputs> {
    // ... Workflow execution logic, task sequencing, dependency resolution ...
  }
}
```

The **Workflow Factory** is responsible for creating and managing workflow instances from workflow definitions, which we will define using JSON Schema. This factory pattern decouples workflow instantiation from the application code, promoting flexibility and easier management of different workflow configurations.

### 2.2. Embracing TypeScript Generics and Strong Typing

A cornerstone of our engine's design is the extensive use of TypeScript generics and strong typing. TypeScript's type system provides significant benefits for building robust and maintainable workflows:

* **Flexibility and Type Safety**: Generics allow us to define tasks and workflows that can operate on various data types while maintaining type safety. This is crucial for handling diverse inputs and outputs in AI workflows.
* **Input/Output Validation**: Strong typing enables compile-time and runtime validation of task inputs and outputs, reducing runtime errors and ensuring data integrity throughout the workflow execution.
* **Code Maintainability**: TypeScript's static typing improves code readability and maintainability, making it easier to understand task interfaces, workflow structures, and data flow. This is especially important for complex AI workflows that may evolve over time.

```typescript
interface Value<T = any> {
  metadata: ValueMetadata;
  value: T;
}

interface LlmQueryValue extends Value<{ query: string }> {}

interface LlmTaskInputs extends TaskInputs {
  mainQuery: LlmQueryValue;
  [key: string]: Value; // Allow any additional inputs
}

interface LlmTaskOutputs extends TaskOutputs {
  generatedContent: Value;
}

class LlmTask extends Task<LlmTaskInputs, LlmTaskOutputs> { ... }
```

## 3. Workflow Definition and Validation

### 3.1. JSON Schema for Declarative Workflow Definitions

We opted for JSON Schema to define our workflows declaratively. JSON Schema offers several advantages:

* **Standardized and Human-Readable**: JSON Schema provides a standardized, human-readable format for defining data structures, making workflow definitions easy to understand and manage.
* **Validation Capabilities**: JSON Schema enables robust validation of workflow definitions, ensuring they adhere to a predefined structure and constraints.
* **Language Agnostic**: JSON Schema is language-agnostic, allowing workflow definitions to be shared and interpreted across different systems and languages if needed.

Our `workflow-schema.json` (as seen in `contextRepoFiles`) defines the structure for workflows, tasks, inputs, outputs, dependencies, and parameter mappings:

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "type": "object",
  "required": [
    "id",
    "inputs",
    "outputs",
    "tasks"
  ],
  // ... definitions for inputs, outputs, tasks, parameterMapping ...
}
```

### 3.2. Implementing JSON Schema Validation in TypeScript

In our TypeScript engine, we utilize the `ajv` library for runtime validation of workflow definitions against our JSON Schema. This ensures that any workflow loaded into the system conforms to the expected structure and rules. The validation process typically involves:

1. Loading the workflow definition from a JSON file.
2. Loading the `workflow-schema.json` schema.
3. Using `ajv` to compile the schema.
4. Validating the workflow definition against the compiled schema.

```typescript
import Ajv from 'ajv';
import * as fs from 'fs/promises';
import * as path from 'path';

const schemaPath = path.join(__dirname, '../config/workflow-schema.json');
const schemaContent = await fs.readFile(schemaPath, 'utf-8');
const schema = JSON.parse(schemaContent);

const ajv = new Ajv();
const validate = ajv.compile(schema);

const workflowDefinition = require('./data_0.json'); // Example workflow definition

if (!validate(workflowDefinition)) {
  throw new Error(`Invalid workflow definition: ${JSON.stringify(validate.errors)}`);
}
```

### 3.3. Handling Task Dependencies

Managing task dependencies is crucial for orchestrating complex workflows. In our system, dependencies are defined within the workflow definition using a `dependsOn` array for each task. This array lists the IDs of tasks that must be completed before the current task can start.

```json
{
  "tasks": [
    {
      "id": "taskA",
      "type": "LLM",
      "dependsOn": []
    },
    {
      "id": "taskB",
      "type": "SEARCH",
      "dependsOn": ["taskA"]
    }
  ]
}
```

Within the `Workflow` class, the `evaluate` method resolves these dependencies by executing tasks in the correct order. This is typically achieved using asynchronous operations and `Promise.all` to manage concurrent task execution while respecting dependency constraints.

## 4. REST API with Express.js: Exposing Workflow Functionality

### 4.1. Setting up the Express.js Server

To make our workflow engine accessible and integrable with other systems, we exposed its functionality through a REST API built with Express.js. The basic setup involves creating an Express application and configuring middleware for request handling and JSON parsing.

```typescript
import express from 'express';
import { WorkflowFactory } from './workflow_factory';
import * as path from 'path';

const app = express();
const port = 3000;

app.use(express.json());

// ... Define routes and start server ...
```

### 4.2. Defining RESTful Endpoints for Workflow Execution

We defined a RESTful endpoint (`/process`) to trigger workflow execution via POST requests. Clients can send workflow input data in the request body, and the server responds with the workflow results in JSON format. The Express route handler handles:

1. Receiving workflow execution requests
2. Loading and validating the workflow definition (potentially from a database or file)
3. Extracting input values from the request body
4. Executing the workflow using the `Workflow` class
5. Returning the workflow outputs in the response

```typescript
app.post('/process', async (req, res) => {
  try {
    const workflowPath = path.join(__dirname, 'tests/__fixtures__/data_0.json');
    const workflow = await WorkflowFactory.fromJson(workflowPath);
    const inputs = [/* ... extract inputs from req.body ... */];
    const result = await workflow.evaluate(inputs);
    res.json(result);
  } catch (error) {
    console.error('Error executing workflow:', error);
    res.status(500).json({ error: error instanceof Error ? error.message : 'An unknown error occurred' });
  }
});
```

## 5. Practical Examples: AI Blog Post Generation Workflow

### 5.1. Workflow Breakdown: Tasks in Action

To illustrate the engine in action, let's consider the blog post generation workflow outlined in `contextOutline`. This workflow is composed of several tasks chained together:

1. **Outline Generation (`outline-generation`)**: An `LlmTask` that takes code changes and web pages as context and generates a blog post outline.
2. **Search Query Generation (`search-query-generation`)**: Another `LlmTask` that, based on the blog post topic, generates search queries to find relevant information.
3. **Search Execution (`search-execution`)**: A `SearchTask` that executes the generated search queries and retrieves search results.
4. **Draft Generation (`draft-generation`)**: An `LlmTask` that uses the outline and search results to write a draft blog post.
5. **Post Refinement (`post-refinement`)**: An `LlmTask` for editing and refining the draft blog post.
6. **Markdown Conversion (`markdown-conversion`)**: A final `LlmTask` to convert the refined blog post into Markdown format.

[Conceptual Workflow Diagram would be here in a real blog post]

### 5.2. Code Snippets and Task Implementations

Let's look at the `LlmTask` and `SearchTask` implementations:

```typescript
class LlmTask extends Task<LlmTaskInputs, LlmTaskOutputs> {
  async run(inputs: LlmTaskInputs): Promise<LlmTaskOutputs> {
    const prompt: LlmMessage = {
      role: 'system',
      content: createPromptText(
        inputs.mainQuery.value.query,
        inputs,
        this.outputParameterMappings
      ),
    };

    const response = await this.aiClient.getCompletion(prompt);
    const json = JSON.parse(response);

    return {
      generatedContent: {
        metadata: this.outputParameterMappings[0].metadata,
        value: json[this.outputParameterMappings[0].valueId].value,
      },
    };
  }
}

class SearchTask extends Task<SearchTaskInputs, SearchTaskOutputs> {
  async run(inputs: SearchTaskInputs): Promise<SearchTaskOutputs> {
    const results = await this.searchClient.search(inputs.searchQuery.value.query);

    return {
      searchResults: {
        metadata: this.outputParameterMappings[0].metadata,
        value: results[0]
      },
    };
  }
}
```

## 6. Overcoming Technical Challenges

### 6.1. Managing Complex Task Dependencies

As workflows grow in complexity, managing task dependencies becomes a significant challenge. We addressed this by:

* **Declarative Dependency Definition**: Using the `dependsOn` array in the workflow definition
* **Dependency Resolution Logic**: Implementing robust dependency resolution in the `Workflow.evaluate` method
* **Cycle Detection**: Incorporating cycle detection logic to prevent infinite loops in workflow execution

### 6.2. Robust Input Validation and Error Handling

Input validation and error handling are critical for workflow reliability. We implemented:

* **TypeScript's Type System**: For compile-time input/output validation
* **JSON Schema Validation**: For runtime validation of workflow definitions
* **Error Boundaries**: For graceful error handling within task execution

## 7. Lessons Learned and Future Directions

Building this TypeScript-based AI workflow engine has provided valuable insights:

* **TypeScript's Benefits**: Enhanced developer productivity and code maintainability
* **Separation of Concerns**: Clear separation proved crucial for managing complexity
* **Declarative Workflow Definitions**: JSON Schema provided flexibility in workflow definition

Future extensions include:

* **Support for Diverse Task Types**: Expanding to support more complex AI algorithms
* **Visual Workflow Editor**: Developing a visual editor for workflow design
* **Enhanced Monitoring and Logging**: Implementing comprehensive tracking capabilities
* **Workflow Versioning and Management**: Adding versioning and lifecycle management features

## Conclusion

Creating a TypeScript-based AI workflow engine offers a powerful approach to orchestrating complex AI tasks. By leveraging TypeScript's strengths and sound architectural principles, we've built a system that addresses the challenges of AI workflow development. While simpler applications might suffice with basic API calls, for applications requiring intricate orchestration, a custom-built engine like this provides a tailored and scalable solution.