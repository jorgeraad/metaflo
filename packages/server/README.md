# Metaflo Server

The server component of the Metaflo AI Workflow Engine, providing GraphQL APIs for workflow management and execution.

## Features

- 🚀 **GraphQL API**: Type-safe API with code generation
- 🤖 **AI Integration**: OpenAI and Gemini support
- 🔍 **Search Tasks**: Google Custom Search integration
- ⚡ **Task Engine**: Robust task execution and dependency management
- 📊 **Run Management**: Comprehensive run history and status tracking
- 🔄 **Event-Driven**: Event-based architecture for decoupled components
- 💾 **Database Abstraction**: Support for multiple database providers
- 🔐 **Authentication**: Integrated with OpenAuth.js

## Technical Stack

- Node.js with TypeScript
- GraphQL with Apollo Server
- PostgreSQL with Drizzle ORM
- Hono for API routing
- Jest for testing
- Valibot/Zod for validation

## Project Structure

```
server/
├── src/
│   ├── auth/          # Authentication utilities
│   ├── db/            # Database abstraction layer
│   ├── events/        # Event-driven architecture
│   ├── graphql/       # GraphQL schema and resolvers
│   ├── lib/           # AI clients and core functionality
│   ├── services/      # Business logic services
│   ├── tasks/         # Task implementations
│   └── workflows/     # Workflow execution engine
├── drizzle/           # Database migrations
└── data/              # Sample data and workflows
```

## Prerequisites

- Node.js >= 18
- TypeScript
- API keys for OpenAI, Gemini, and Google Search

## Environment Setup

Copy `.env.example` to `.env` and configure:

```env
OPENAI_API_KEY=your_openai_key
GEMINI_API_KEY=your_gemini_key
GOOGLE_SEARCH_API_KEY=your_search_key
GOOGLE_SEARCH_ENGINE_ID=your_search_engine_id
DATABASE_URL=postgresql://username:password@localhost:5432/metaflo
```

## Development

```bash
# Install dependencies
npm install

# Generate types from GraphQL schema
npm run codegen

# Start development server
npm run dev

# Run tests
npm test

# Database operations
npm run db:generate  # Generate Drizzle migrations
npm run db:push     # Apply schema changes to database
npm run db:studio   # Open Drizzle Studio UI for database browsing

# Build for production
npm run build
```

## Current Status

### Implemented

- ✅ Core workflow execution engine
- ✅ GraphQL API and schema
- ✅ AI provider integration
- ✅ PostgreSQL and JSON file database support
- ✅ Event-driven architecture
- ✅ Search task implementation
- ✅ Workflow tasks for composition
- ✅ Authentication integration
- ✅ Error handling
- ✅ Test infrastructure

### In Progress

- ⚙️ Task result streaming
- ⚙️ Enhanced error recovery
- ⚙️ Performance optimization
- ⚙️ Real-time updates with WebSockets

### Planned

- 📋 Custom task type framework
- 📋 Advanced monitoring
- 📋 Caching layer
- 📋 Rate limiting and quotas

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
    }
    createdAt
    updatedAt
  }
}

# Get workflow runs
query GetWorkflowRuns(
  $workflowId: ID!
  $status: RunStatus
  $startDate: String
  $endDate: String
) {
  workflowRuns(
    workflowId: $workflowId
    status: $status
    startDate: $startDate
    endDate: $endDate
  ) {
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
}

input UpdateWorkflowInput {
  name: String
  description: String
  tasks: [UpdateTaskInput!]
}
```
