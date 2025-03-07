# Metaflo Client - Next.js Application

This is the frontend client for the Metaflo Workflow Engine built with Next.js.

## Getting Started

### Prerequisites

- Node.js 18.x or later
- npm or yarn

### Installation

1. Install dependencies:

```
npm install
```

or

```
yarn install
```

### Development

To run the development server:

```
npm run dev
```

or

```
yarn dev
```

The application will be available at [http://localhost:3000](http://localhost:3000).

### Building for Production

To build the application for production:

```
npm run build
```

or

```
yarn build
```

To start the production server:

```
npm run start
```

or

```
yarn start
```

## Project Structure

- `/src/app`: Next.js App Router structure
  - `/components`: Reusable UI components
  - `/hooks`: Custom React hooks
  - `/lib`: Utility functions and libraries
  - `/pages`: Original page components (now adapted for Next.js)
  - `/services`: API services and data fetching
  - `/utils`: Helper utilities

## Environment Variables

Create a `.env.local` file in the root directory with the following variables:

```
NEXT_PUBLIC_API_URL=http://localhost:3000/api
NEXT_PUBLIC_GRAPHQL_URL=http://localhost:3000/graphql
```

Adjust these URLs according to your backend configuration.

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
