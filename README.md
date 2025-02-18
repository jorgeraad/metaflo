# Metaflo: AI Workflow Engine
A powerful TypeScript-based workflow engine for orchestrating AI tasks, with a modern React frontend and GraphQL backend.

## Features
- 🔒 **Type-Safe Workflows**: Built with TypeScript for robust type checking and IDE support
- 🌐 **Multiple AI Providers**: Supports OpenAI and Google's Generative AI (Gemini)
- 🔍 **Search Integration**: Built-in support for search operations with Google Custom Search
- 📊 **Modern UI**: React-based frontend with real-time workflow monitoring
- 🚀 **GraphQL API**: Strong-typed API with comprehensive workflow operations
- ✨ **Easy Configuration**: JSON-based workflow definitions with schema validation
- 📈 **Run History**: Detailed execution history and task outputs
- 🎯 **Task Dependencies**: Support for complex workflow dependencies

## Project Structure
```
├── client/                    # React frontend application
│   ├── src/
│   │   ├── components/       # Reusable UI components
│   │   ├── pages/           # Route-based components
│   │   ├── hooks/           # Custom React hooks
│   │   ├── services/        # API integration
│   │   └── utils/           # Utility functions
├── server/                    # Backend server implementation
│   ├── src/
│   │   ├── lib/             # Core library code and AI clients
│   │   ├── model/           # Data models
│   │   ├── tasks/           # Task implementations
│   │   └── tests/           # Test suites
└── shared/                    # Shared TypeScript types
```

## Prerequisites

- Node.js >= 14
- npm or yarn
- API keys for:
  - OpenAI
  - Google (Gemini)
  - Google Custom Search

## Quick Start

1. Install dependencies:
```bash
# Install dependencies for all workspaces
npm install
```

2. Set up environment variables:
```bash
# Copy and configure the environment file
cp server/.env.example server/.env
```

3. Start the development servers:
```bash
# Start both frontend and backend
npm run dev
```

## Environment Variables
Required in `server/.env`:
```env
OPENAI_API_KEY=your_openai_key
GEMINI_API_KEY=your_gemini_key
GOOGLE_SEARCH_API_KEY=your_search_key
GOOGLE_SEARCH_ENGINE_ID=your_search_engine_id
```

## Development Scripts
```bash
# Generate GraphQL types
npm run codegen

# Run tests
npm test

# Build all packages for production
npm run build
```

## Current Status

### Implemented Features
- ✅ GraphQL API with comprehensive workflow operations
- ✅ React-based workflow management UI
- ✅ Multiple AI provider support (OpenAI, Gemini)
- ✅ Search task integration
- ✅ JSON Schema validation
- ✅ Task dependency management
- ✅ Run history and task outputs

### In Progress
- ⚙️ Real-time workflow execution updates
- ⚙️ Advanced error handling and recovery
- ⚙️ Persistent workflow storage
- ⚙️ Task result streaming
- ⚙️ Production deployment configuration

### Planned Features
- 📋 AI workflow optimization
- 📋 Custom task type builder
- 📋 Workflow templates
- 📋 Collaborative features
- 📋 Analytics dashboard
