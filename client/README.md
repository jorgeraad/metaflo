# Metaflo Client

The client-side web application for the Metaflo AI Workflow Engine, providing a user-friendly interface for creating, managing, and executing AI workflows.

## Features

- 🎨 **Visual Workflow Builder**: Intuitive interface for creating and editing workflows
- 📊 **Real-time Monitoring**: Live updates on workflow execution progress
- 🔍 **Run History**: Detailed history and analytics of workflow executions
- 🔐 **Type-Safe**: Built with TypeScript for robust type checking
- 🎯 **Provider Support**: Interface with multiple AI providers (OpenAI, Gemini)
- 💾 **Persistence**: Save and manage your custom workflows

## Available Routes

### Home
- Path: `/`
- Description: Main landing page of the application

### Workflow List
- Path: `/workflows`
- Description: Displays a list of all your saved workflows

### Create Workflow
- Path: `/workflows/create`
- Description: Interface for creating new workflows

### Workflow Details
- Path: `/workflows/:workflowId`
- Description: View details of a specific workflow and run it
- Parameters:
  - `workflowId`: The unique identifier of the workflow

### Edit Workflow
- Path: `/workflows/:workflowId/edit`
- Description: Edit existing system workflows (Premium feature)
- Parameters:
  - `workflowId`: The unique identifier of the workflow

### Workflow Runs
- Path: `/workflows/:workflowId/runs`
- Description: View a list of all runs for a specific workflow
- Parameters:
  - `workflowId`: The unique identifier of the workflow

### Run Details
- Path: `/workflows/:workflowId/runs/:runId`
- Description: View detailed information about a specific workflow run
- Parameters:
  - `workflowId`: The unique identifier of the workflow
  - `runId`: The unique identifier of the run

## Technical Stack

- **Framework**: React with TypeScript
- **State Management**: [To be implemented]
- **UI Components**: [To be implemented]
- **API Integration**: REST client for workflow engine backend
- **Real-time Updates**: [To be implemented] for live execution monitoring

## Project Structure

```
client/
├── src/
│   ├── components/     # Reusable UI components
│   ├── pages/         # Route-based page components
│   ├── services/      # API and backend services
│   ├── hooks/         # Custom React hooks
│   ├── store/         # State management
│   ├── types/         # TypeScript definitions
│   └── utils/         # Helper functions
```

## Development

1. Install dependencies:
```bash
npm install
```

2. Start the development server:
```bash
npm start
```

The application will be available at `http://localhost:3000` by default.

## Upcoming Features

### Phase 1
- ⚙️ Workflow Builder UI
- ⚙️ Real-time execution monitoring
- ⚙️ Basic workflow management
- ⚙️ Integration with backend API

### Phase 2
- 📋 Advanced workflow templates
- 📋 Workflow version control
- 📋 Rich execution history and analytics
- 📋 Collaborative features

### Phase 3
- 📋 AI-assisted workflow optimization
- 📋 Custom task type builder
- 📋 Workflow sharing marketplace
- 📋 Advanced monitoring and debugging tools
