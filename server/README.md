# Metaflo Server

The server component of the Metaflo AI Workflow Engine, providing GraphQL APIs for workflow management and execution.

## GraphQL Schema

### Queries

```graphql
# Get all workflows
query GetWorkflows {
  workflows {
    id
    name
    description
    lastRun
    createdAt
    updatedAt
  }
}

# Get a specific workflow
query GetWorkflow($id: ID!) {
  workflow(id: $id) {
    id
    name
    description
    lastRun
    tasks {
      id
      type
      name
      config
      dependsOn
    }
    createdAt
    updatedAt
  }
}

# Get workflow runs
query GetWorkflowRuns($workflowId: ID!, $status: RunStatus, $startDate: String, $endDate: String) {
  workflowRuns(workflowId: $workflowId, status: $status, startDate: $startDate, endDate: $endDate) {
    id
    workflowId
    status
    startedAt
    completedAt
    duration
  }
}

# Get run details
query GetWorkflowRun($workflowId: ID!, $runId: ID!) {
  workflowRun(workflowId: $workflowId, runId: $runId) {
    id
    workflowId
    status
    startedAt
    completedAt
    duration
    tasks {
      id
      taskId
      status
      startedAt
      completedAt
      output
      error
    }
  }
}
```

### Mutations

```graphql
# Create a workflow
mutation CreateWorkflow($input: CreateWorkflowInput!) {
  createWorkflow(input: $input) {
    id
    name
    description
    tasks {
      id
      type
      name
      config
      dependsOn
    }
  }
}

# Update a workflow
mutation UpdateWorkflow($id: ID!, $input: UpdateWorkflowInput!) {
  updateWorkflow(id: $id, input: $input) {
    id
    name
    description
    tasks {
      id
      type
      name
      config
      dependsOn
    }
  }
}

# Delete a workflow
mutation DeleteWorkflow($id: ID!) {
  deleteWorkflow(id: $id)
}

# Run a workflow
mutation RunWorkflow($id: ID!) {
  runWorkflow(id: $id) {
    id
    workflowId
    status
    startedAt
  }
}
```

### Types

```graphql
type Workflow {
  id: ID!
  name: String!
  description: String!
  lastRun: String
  tasks: [Task!]!
  createdAt: String!
  updatedAt: String!
}

type Task {
  id: ID!
  type: TaskType!
  name: String!
  config: JSON!
  dependsOn: [ID!]!
}

type WorkflowRun {
  id: ID!
  workflowId: ID!
  status: RunStatus!
  startedAt: String!
  completedAt: String
  duration: String
  tasks: [TaskRun!]!
}

type TaskRun {
  id: ID!
  taskId: ID!
  status: TaskStatus!
  startedAt: String
  completedAt: String
  output: JSON
  error: String
}

enum TaskType {
  LLM
  SEARCH
  CUSTOM
}

enum RunStatus {
  RUNNING
  COMPLETED
  FAILED
}

enum TaskStatus {
  PENDING
  RUNNING
  COMPLETED
  FAILED
}

scalar JSON

input CreateWorkflowInput {
  name: String!
  description: String!
  tasks: [CreateTaskInput!]!
}

input CreateTaskInput {
  type: TaskType!
  name: String!
  config: JSON!
  dependsOn: [ID!]!
}

input UpdateWorkflowInput {
  name: String
  description: String
  tasks: [UpdateTaskInput!]
}
```

## Development

### Prerequisites
- Node.js >= 14
- TypeScript
- API keys for:
  - OpenAI
  - Google (Gemini)
  - Google Custom Search

### Environment Setup
Copy `.env.example` to `.env` and configure:
```env
OPENAI_API_KEY=your_openai_key
GEMINI_API_KEY=your_gemini_key
GOOGLE_SEARCH_API_KEY=your_search_key
GOOGLE_SEARCH_ENGINE_ID=your_search_engine_id
```

### Running the Server
```bash
# Install dependencies
npm install

# Generate TypeScript types from GraphQL schema
npm run codegen

# Start development server
npm run dev

# Build for production
npm run build

# Start production server
npm start

# Run tests
npm test
