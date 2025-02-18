# Metaflo Client
The client-side web application for the Metaflo AI Workflow Engine, providing a user-friendly interface for creating, managing, and executing AI workflows.

## Features
- 🎨 **Visual Workflow Builder**: Intuitive interface for creating and editing workflows
- 📊 **Real-time Monitoring**: Live updates on workflow execution progress
- 🔍 **Run History**: Detailed history and analytics of workflow executions
- 🔐 **Type-Safe**: Built with TypeScript and GraphQL codegen
- 🎯 **Provider Support**: Interface with OpenAI and Google Gemini
- 💾 **Task Management**: Configure and manage complex task dependencies

## Available Routes
- `/`: Home page and dashboard
- `/workflows`: List of all workflows
- `/workflows/create`: Create new workflows
- `/workflows/:workflowId`: View and run specific workflow
- `/workflows/:workflowId/edit`: Edit existing workflows
- `/workflows/:workflowId/runs`: View workflow run history
- `/workflows/:workflowId/runs/:runId`: Detailed run information

## Technical Stack
- **Framework**: React 18 with TypeScript
- **State Management**: React Context and custom hooks
- **UI Components**: Custom components with CSS modules
- **API Integration**: GraphQL with type generation
- **Development**: Vite for fast development and building

## Project Structure
```
client/
├── src/
│   ├── components/     # Reusable UI components
│   ├── pages/         # Route-based page components
│   ├── services/      # GraphQL services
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
npm run dev
```

The application will be available at `http://localhost:5173` by default.

## Current Status

### Implemented
- ✅ Basic workflow management
- ✅ GraphQL integration
- ✅ Task configuration UI
- ✅ Run history viewing
- ✅ Error boundary implementation
- ✅ Loading states
- ✅ Responsive layout

### In Progress
- ⚙️ Real-time execution updates
- ⚙️ Enhanced error handling
- ⚙️ Task result streaming
- ⚙️ Advanced task configuration

### Planned
- 📋 Workflow templates
- 📋 Drag-and-drop task builder
- 📋 Advanced analytics
- 📋 Collaborative features
