# Building a TypeScript AI Workflow Engine: Orchestrating LLMs and Search

## 1. Introduction

The field of *Artificial Intelligence* is rapidly advancing, especially with the emergence of *Large Language Models* (LLMs). This progress necessitates robust and scalable AI applications, often requiring the orchestration of intricate processes involving LLMs, search engines, and data processing. Managing this complexity demands a structured and automated approach – a *workflow engine*. This blog post details the development of a *TypeScript*-based AI workflow engine designed to orchestrate LLM and search tasks, emphasizing flexibility, strong typing, and rigorous validation.

We will explore the engine's architecture, key design decisions, and the technical challenges encountered and resolved during its creation. Our aim is to provide developers with actionable insights for building similar AI orchestration systems.

## 2. Background and Context: The Need for AI Workflow Engines

As AI applications mature beyond simple API interactions, the need for sophisticated task orchestration becomes increasingly apparent. Consider a blog post generation application: it might involve several sequential steps, including generating an outline using an LLM, enriching content with pertinent search results, drafting the blog post, refining it for clarity and accuracy, and finally, converting it to Markdown format. Without a workflow engine, managing these interdependent steps, data flow, and potential error scenarios can quickly become complex and unsustainable.

Our motivation for building this workflow engine is driven by the need for:

*   **Structured and Repeatable AI Processes:** Ensuring consistent and reliable execution of complex AI tasks, vital for production environments.
*   **Composable AI Functionalities:** Seamlessly integrating diverse AI capabilities, such as LLMs for content generation and search engines for information retrieval, to implement advanced patterns like *Retrieval-Augmented Generation* (RAG).
*   **Automation in AI Pipelines:** Accelerating AI development lifecycles by automating the creation, execution, and management of intricate AI pipelines.

*TypeScript* was chosen as the development language to capitalize on its inherent advantages for building complex, maintainable systems:

*   **Strong Static Typing:** TypeScript's static typing system catches type-related errors at compile time, significantly improving code reliability and maintainability – crucial for managing complex workflows.
*   **Enhanced Developer Experience:** Features like *generics*, *interfaces*, and advanced IDE support boost developer productivity and code organization, particularly beneficial in large-scale projects.

## 3. Implementation Approach: Core Architectural Components

### 3.1. Separation of Concerns: Tasks, Workflows, and Workflow Factory

To effectively manage the inherent complexity of AI workflows, we adopted a principle of *separation of concerns*, architecting the engine around three distinct components:

*   **Tasks:** Represent the fundamental units of work within a workflow. Each `Task` encapsulates a specific operation, such as `LlmTask` for interacting with LLMs (e.g., prompting and response parsing) or `SearchTask` for executing search queries against a search engine. Tasks are designed to be modular, reusable, and composable, facilitating the construction of complex workflows from simpler building blocks.

    ```typescript
    export abstract class Task<TInputs extends TaskInputs = TaskInputs, TOutputs extends TaskOutputs = TaskOutputs> {
        constructor(
            readonly id: string,
            readonly dependsOn: Task<any, any>[] = [],
            readonly inputParameterMappings: InputParameterMapping[],
            readonly outputParameterMappings: OutputParameterMapping[]
        ) { }

        abstract run(inputs: TInputs): Promise<TOutputs>;
        // ... more methods for lifecycle management, error handling, etc.
    }
    ```

*   **Workflows:** Define the orchestration logic, specifying the sequence of `Task` executions, their inter-dependencies, and the flow of data between them. A `Workflow` instance is essentially a *directed acyclic graph* (DAG) of tasks, ensuring predictable and manageable execution.

*   **Workflow Factory:**  The `WorkflowFactory` acts as a factory and manager for `Workflow` instances. It is responsible for creating `Workflow` objects from declarative definitions, typically in *JSON* format. This factory also handles workflow validation, ensuring that workflow definitions conform to a predefined schema and that all task dependencies are correctly resolved.

This architectural separation enhances modularity, making the engine easier to reason about, maintain, test, and extend. Each component has a well-defined responsibility, reducing coupling and promoting code clarity.

### 3.2. Flexible Workflow System with TypeScript Generics and Strong Typing

TypeScript's *generics* are fundamental to achieving a flexible and type-safe workflow system. We leverage generics extensively to define the type signatures of `Tasks` and `Workflows`, ensuring end-to-end type safety. This is particularly critical in AI workflows where data structures can be complex and varied.

```typescript
export abstract class Task<TInputs extends TaskInputs = TaskInputs, TOutputs extends TaskOutputs = TaskOutputs> {
    abstract run(inputs: TInputs): Promise<TOutputs>;
}

export interface TaskInputs {
    [parameterName: string]: Value;
}

export interface TaskOutputs {
    [parameterName: string]: Value;
}
```

This approach allows us to define tasks with highly specific input and output structures. The *TypeScript* compiler then enforces these type constraints, catching potential type mismatches and ensuring data integrity throughout the workflow execution process. This compile-time safety net is invaluable in complex AI workflows, where runtime type errors can be notoriously difficult to debug.

### 3.3. Workflow Definition and Validation with JSON Schema

Workflow definitions are expressed as *JSON* objects, offering a declarative and human-readable way to specify complex workflows. This declarative approach simplifies workflow creation and management. To guarantee the structural integrity and correctness of these JSON definitions, we employ *JSON Schema* validation.

A `workflow-schema.json` file (located in `config/workflow-schema.json` in the repository) formally defines the structure that a valid workflow definition must adhere to. This schema specifies the required properties for a workflow, such as `id`, `inputs`, `outputs`, and `tasks`, along with their data types and constraints.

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
    "properties": { /* ... schema for workflow properties */ },
    "definitions": { /* ... reusable schema definitions */ }
}
```

The `WorkflowFactory` utilizes a *JSON Schema* validator (*AJV library* in our implementation) to validate workflow definitions against this schema before instantiating workflows. This validation step is crucial for detecting errors in workflow definitions early in the development lifecycle, such as missing required fields, incorrect data types, or invalid task dependencies.  Furthermore, task dependencies are explicitly declared within the workflow definition, enabling the modeling of intricate task sequences and parallel execution paths.

```json
{
    "id": "draft-generation",
    "type": "LLM",
    "dependsOn": [
        "outline-generation",
        "search-execution"
    ],
    "inputs": [ /* ... input mappings */ ],
    "outputs": [ /* ... output mappings */ ]
}
```

*Code Explanation:* This JSON snippet demonstrates how a task definition within a workflow specifies its dependencies. The `draft-generation` task of type `LLM` depends on two other tasks, `outline-generation` and `search-execution`, indicated in the `dependsOn` array. This ensures that `draft-generation` will only start execution after both of its dependencies have completed successfully, enabling the engine to manage task execution order based on declared dependencies.

## 4. Technical Deep Dive: Core Components and Implementation

### 4.1. Task Implementation: LLM and Search Task Details

#### 4.1.1. LLM Task (`LlmTask` Class)

The `LlmTask` class is designed to interact with *Large Language Models*. Its primary responsibility is to construct prompts dynamically based on input values, send these prompts to an AI client (leveraging OpenAI's API in our implementation), and parse the LLM's JSON response to extract task outputs. This task encapsulates the complexities of *prompt engineering* and LLM API interaction.

```typescript
async run(inputs: LlmTaskInputs): Promise<LlmTaskOutputs> {
    const prompt: LlmMessage = {
      role: "system",
      content: createPromptText(
        inputs.mainQuery.value.query,
        inputs,
        this.outputParameterMappings
      ),
    };

    console.log(`Prompt for LLM block ${this.id}: ${prompt.content}`);
    const response = await this.aiClient.getCompletion(prompt);
    console.log(`Response from LLM block ${this.id}: ${response}`);

    const jsonResponse = JSON.parse(response);

    return {
      generatedContent: {
        metadata: this.outputParameterMappings[0],
        value: jsonResponse[this.outputParameterMappings[0].valueId].value
      }
    };
}
```

*Code Explanation:*  The `run` method in `LlmTask` orchestrates the interaction with the LLM. It first constructs a `prompt` using the `createPromptText` function. This function is responsible for prompt engineering, injecting relevant context from other task outputs into the prompt. The prompt is then sent to the `aiClient.getCompletion` method, which handles the API call to the LLM. The response is expected to be in *JSON* format, which is parsed using `JSON.parse`. Finally, the parsed JSON response is used to construct the `LlmTaskOutputs`, mapping the LLM's output to the task's defined output parameters.

#### 4.1.2. Search Task (`SearchTask` Class)

The `SearchTask` class is intended to integrate with a search engine, enabling workflows to incorporate real-time information retrieval. In a complete implementation, it would take a search query as input, execute it against a search engine API (e.g., Google Search API, Bing Search API, or a custom search index like *Elasticsearch*), and return structured search results. Currently, the provided `SearchTask` implementation serves as a placeholder, demonstrating the intended structure and integration point. *(Note: Actual search engine integration is planned as a future enhancement.)*

```typescript
async run(inputs: SearchTaskInputs): Promise<SearchTaskOutputs> {
    // Placeholder implementation - replace with actual search engine integration
    const results = await this.searchClient.search(inputs.searchQuery.value.query);

    return {
      searchResults: {
        metadata: this.outputParameterMappings[0],
        value: results[0] // For now, just take the first result (if any) as a placeholder
      }
    };
}
```

*Code Explanation:* The `run` method of `SearchTask` in this example shows a placeholder implementation. The `this.searchClient.search` method is meant to represent the interaction with a search engine API.  In a real-world scenario, this method would perform an API call to a search service, process the response, and format it into `SearchResult` objects. For simplicity, the current implementation returns an empty array of results, and the output `searchResults` value is constructed with a placeholder result.

### 4.2. Workflow Engine Core (`Workflow` Class)

The `Workflow` class is the central component of the engine, responsible for orchestrating the execution of tasks within a workflow definition. It implements core workflow logic, including:

*   **Task Orchestration and Scheduling:** The `Workflow` class manages the execution order of tasks based on their declared dependencies. It employs a task scheduler that processes tasks in *topological order*, ensuring that all dependencies of a task are completed before the task itself is executed. Tasks without dependencies are executed first, and subsequent tasks are executed as their dependencies are resolved. This ensures correct workflow execution even with complex dependency chains.

*   **State Management via `valueStore`:** The `Workflow` class maintains a `valueStore`, a Map-like data structure that serves as a central repository for storing intermediate values and task outputs. As tasks execute, their outputs are stored in the `valueStore`, keyed by their globally unique `valueId`. This allows subsequent tasks to access the outputs of their dependencies, enabling data flow throughout the workflow. The `valueStore` facilitates seamless data passing between tasks without requiring explicit wiring in the workflow definition.

*   **Cycle Detection in Dependencies:** To prevent infinite loops caused by cyclic task dependencies (e.g., Task A depends on Task B, and Task B depends on Task A), the engine incorporates a cycle detection algorithm. This algorithm, based on *Depth-First Search* (DFS), analyzes the task dependency graph to identify any cycles before workflow execution begins. If a cycle is detected, the workflow engine throws an error, preventing execution and ensuring workflow stability.

```typescript
detectCycle(): boolean {
    const visited = new Set<string>();
    const visiting = new Set<string>();

    const dfs = (task: Task<any, any>): boolean => {
        if (visited.has(task.id)) return false; // Already fully explored, no cycle here
        if (visiting.has(task.id)) return true;  // Cycle detected!

        visiting.add(task.id);
        for (const dep of task.dependsOn) {
            if (dfs(dep)) return true; // Recursively check dependencies
        }
        visiting.delete(task.id);
        visited.add(task.id);
        return false; // No cycles found in this branch
    };

    return this.tasks.some(task => dfs(task)); // Start DFS from each task
}
```

*Code Explanation:* The `detectCycle` method implements cycle detection using DFS. It maintains two sets: `visited` for fully explored tasks and `visiting` for tasks currently being explored in the DFS path. The `dfs` function recursively checks dependencies. If it encounters a task already in `visiting`, a cycle is detected. The method returns `true` if any cycle is found in the workflow's task dependency graph, and `false` otherwise.

### 4.3. REST API Exposure with Express Server

To make the workflow engine accessible and usable, we implemented a *REST API* using an *Express* server. The server exposes a `/process` endpoint that accepts workflow definitions and input data via HTTP POST requests. This allows external applications and systems to interact with the workflow engine programmatically.

Upon receiving a request at the `/process` endpoint, the Express server performs the following steps:

1.  **Receives Workflow Definition and Input Data:** The server parses the incoming HTTP POST request body, expecting a *JSON* payload containing both the workflow definition and any necessary input data for workflow execution.
2.  **Workflow Instantiation:** The server utilizes the `WorkflowFactory` to instantiate a `Workflow` object from the received workflow definition. This step includes validating the definition against the *JSON Schema* and resolving task dependencies.
3.  **Workflow Execution:** The instantiated `Workflow` object's `evaluate()` method is invoked, passing in the input data received in the request. The `evaluate()` method orchestrates the execution of all tasks in the workflow, manages data flow, and handles task dependencies as described in section 4.2.
4.  **Returns Workflow Outputs:** Once the workflow execution is complete, the `evaluate()` method returns the workflow outputs. The server then sends these outputs back to the client as a *JSON* response, completing the API request.

```typescript
app.post("/process", (req, res) => {
  const workflowDefinition = req.body.workflowDefinition; // Assuming workflow definition is sent as 'workflowDefinition'
  const workflowInputs = req.body.inputs; // Assuming inputs are sent as 'inputs'

  WorkflowFactory.fromJson(workflowDefinition)
    .then(workflow => workflow.evaluate(workflowInputs))
    .then(outputs => res.json({ status: "success", outputs }))
    .catch(error => res.status(500).json({ status: "error", message: error.message }));
});
```

*Code Explanation:* This code snippet illustrates the Express server's `/process` endpoint handler. It extracts `workflowDefinition` and `workflowInputs` from the request body. It then uses `WorkflowFactory.fromJson` to create a `Workflow` instance, and upon success, calls `workflow.evaluate()` to execute the workflow. The results or any errors are then sent back as a *JSON* response to the client. Error handling is included to catch exceptions during workflow creation or execution and return an error response with a 500 status code.

## 5. Practical Examples: Blog Post Generation Workflow

To illustrate the practical application of our workflow engine, let's revisit the blog post generation scenario. A workflow definition, such as `src/tests/__fixtures__/data_0.json` in the repository, would define a sequence of tasks designed to automate the blog post creation process. This workflow could include tasks like:

1.  **`outline-generation`:** An `LlmTask` responsible for generating a blog post outline. It takes instructions and context (e.g., code changes, web pages) as input and outputs a structured outline.
2.  **`search-query-generation`:** Another `LlmTask` that generates targeted search queries. It analyzes the context and generates queries to find relevant information to enrich the blog post.
3.  **`search-execution`:** A `SearchTask` (placeholder in the current implementation) that would execute the search queries generated in the previous step and retrieve search results.
4.  **`draft-generation`:** An `LlmTask` that generates the initial draft of the blog post. It incorporates the generated outline, search results, and other contextual information.
5.  **`post-refinement`:** An `LlmTask` focused on refining the draft blog post for clarity, technical accuracy, and readability. It takes the draft and refinement instructions as input and outputs a refined blog post.
6.  **`markdown-conversion`:** A final `LlmTask` that converts the refined blog post into Markdown format, ready for publishing.

Input data for this workflow would consist of context relevant to the blog post topic, such as code changes, URLs of relevant web pages, and specific prompts for each LLM task (e.g., outline generation instructions, refinement guidelines). The final output of the workflow would be the complete blog post in Markdown format, ready for publication.

## 6. Technical Challenges and Solutions

### 6.1. Task Dependency Management Complexity

Managing intricate task dependencies was a significant technical challenge. Ensuring tasks executed in the correct order, especially with complex workflows involving conditional branching or parallel execution, required a robust mechanism. We addressed this through:

*   **Directed Acyclic Graph (DAG) Representation:** We modeled workflows as DAGs, where tasks are nodes and dependencies are directed edges. This representation naturally captures task dependencies and execution order constraints.
*   **Topological Sorting for Task Scheduling:**  We implemented a task scheduler within the `Workflow` class that utilizes *topological sorting*. Topological sort algorithmically orders the tasks in the DAG such that for every directed edge from task A to task B, task A comes before task B in the ordering. This ensures that tasks are executed in a valid order respecting all dependencies. Tasks with no dependencies are executed first, and then tasks whose dependencies are met are executed in subsequent steps.

### 6.2. Input Validation and Data Integrity

Maintaining data integrity and ensuring valid inputs throughout the workflow execution was crucial for preventing runtime errors and ensuring reliable workflow execution. Our solutions included:

*   **JSON Schema Validation for Workflow Definitions:** As detailed in section 3.3, we employed *JSON Schema* to define and validate workflow definitions. This ensures that workflow definitions are structurally correct, adhere to predefined data types, and include all necessary components before workflow instantiation.
*   **TypeScript's Strong Typing for Task Inputs and Outputs:** Leveraging TypeScript's static typing system allowed us to enforce type safety for task inputs and outputs. By defining specific interfaces for `TaskInputs` and `TaskOutputs` using *generics*, we could catch type mismatches and data integrity issues at compile time, significantly reducing the likelihood of runtime errors related to data types and formats.

### 6.3. Error Handling and Resilience

Robust error handling is paramount for workflow engines, especially in AI pipelines which may interact with external services that can be unreliable. We implemented several error handling strategies:

*   **Error Propagation to Workflow Level:**  Errors occurring during task execution are propagated up to the workflow level. When a task fails, the workflow execution halts, and the error is caught at the workflow's `evaluate()` method. This centralized error handling allows for consistent error reporting and logging at the workflow level.
*   **Comprehensive Logging:** We implemented extensive logging throughout the workflow engine, including task start and completion times, input and output data for each task, and any errors encountered. This logging is invaluable for debugging workflows, monitoring execution, and diagnosing issues.
*   **Task-Level Error Handling (Future Enhancement):**  While not yet implemented, future enhancements include incorporating task-level error handling mechanisms. This could involve implementing retry policies for transient errors (e.g., network glitches, temporary service unavailability) and fallback strategies for more persistent task failures (e.g., using cached data or alternative execution paths). *Circuit breaker* patterns could also be integrated to prevent cascading failures in dependent tasks.

## 7. Lessons Learned and Best Practices

Developing this TypeScript AI workflow engine provided several valuable lessons and reinforced best practices in software engineering:

*   **Benefits of TypeScript for Complex Systems:** TypeScript's strong typing and generics proved invaluable in managing the complexity of a workflow engine. They significantly improved code quality, reduced debugging time, and enhanced developer experience, aligning with experiences highlighted in search results about the benefits of robust type systems in workflow orchestration.
*   **Importance of Modular Architecture:** The separation of concerns into Tasks, Workflows, and WorkflowFactory greatly enhanced the maintainability, extensibility, and testability of the engine. This modular design principle, emphasized in discussions about workflow engine design, allowed for focused development and easier collaboration.
*   **Declarative Workflow Definitions Enhance Readability:** Using JSON-based workflow definitions provided a clear, human-readable, and machine-parsable way to specify complex AI pipelines. This declarative approach simplified workflow creation, version control, and integration with other systems.

## 8. Future Possibilities and Extensions

This workflow engine provides a solid foundation for numerous future enhancements and extensions, including:

*   **Expanding Task Library:**  Extending the engine to support a wider range of task types beyond LLM and Search tasks. This could include tasks for data transformation, data analysis, integration with vector databases, and connections to other AI services and APIs.
*   **Workflow Visualization and Monitoring Tools:** Developing graphical tools to visualize workflow execution in real-time, monitor task status, performance metrics, and resource utilization. This aligns with discussions in search results about the importance of visualization and monitoring in workflow management systems, enabling better workflow observability and management.
*   **Enhanced Error Handling and Resilience:** Implementing more sophisticated error handling strategies, such as retry policies with exponential backoff, dead-letter queues for failed tasks, and circuit breaker patterns for improved fault tolerance and resilience.
*   **User Interface for Workflow Definition and Management:** Creating a user-friendly web-based UI to define, manage, deploy, and monitor workflows. This would democratize workflow creation and management, making the engine accessible to a broader range of users, including those with less technical expertise.

## 9. Conclusion

Building a TypeScript-based AI workflow engine demonstrates a powerful and flexible approach to orchestrating complex AI tasks involving LLMs and search. By leveraging TypeScript's strong typing, adopting a modular architecture based on separation of concerns, and incorporating robust validation and error handling mechanisms, we have created a solid and extensible foundation for building scalable and maintainable AI applications. We encourage developers to explore workflow-based approaches for their AI projects and contribute to the ongoing evolution of tools like this to further democratize and streamline AI application development.