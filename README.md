# AI Workflow Engine: Type-Safe AI Task Orchestration

A powerful TypeScript-based workflow engine for orchestrating AI tasks, supporting multiple LLM providers and search operations with strong type safety.

## Features

- 🔒 **Type-Safe Workflows**: Built with TypeScript for robust type checking and IDE support
- 🔄 **Flexible Task System**: Modular architecture supporting LLM operations and search tasks
- ✅ **JSON Schema Validation**: Validates workflow definitions against a schema
- 🌐 **Multiple AI Providers**: Supports OpenAI and Google's Generative AI
- 🔍 **Search Integration**: Built-in support for search operations
- 🚀 **RESTful API**: Express.js server exposing workflow functionality
- ✨ **Easy Configuration**: JSON-based workflow definitions

## Installation

```bash
# Clone the repository
git clone <repository-url>
cd ai-workflow-engine

# Install dependencies for all workspaces
npm install

# Set up environment variables
cp server/.env.example server/.env
```

### Dependencies
- `@google/generative-ai`: Google's Generative AI client
- `@googleapis/customsearch`: Google Custom Search API client
- `ajv`: JSON Schema validation
- `dotenv`: Environment variable management
- `openai`: OpenAI API client

### Development Dependencies
- `express`: Web server framework
- `jest`: Testing framework
- `nodemon`: Development server with hot reload
- `ts-jest`: TypeScript support for Jest
- `ts-node`: TypeScript execution environment
- `typescript`: TypeScript compiler

### Environment Setup
```bash
# Copy the example environment file
cp .env.example .env

# Edit .env with your API keys:
# - OPENAI_API_KEY
# - GEMINI_API_KEY
# - GOOGLE_SEARCH_API_KEY
# - GOOGLE_SEARCH_ENGINE_ID
```

## Project Structure

```
├── server/                     # Backend server implementation
│   ├── config/
│   │   └── workflow-schema.json  # JSON Schema for workflow validation
│   ├── data/
│   │   ├── inputs/            # Input data and configurations
│   │   ├── outputs/           # Generated outputs
│   │   └── workflows/         # Workflow definition files
│   ├── src/
│   │   ├── lib/              # Core library code
│   │   │   ├── ai_client_factory.ts
│   │   │   ├── ai_clients/   # AI provider implementations
│   │   │   └── search_client.ts
│   │   ├── model/            # Data models and types
│   │   ├── tasks/            # Task implementations
│   │   ├── server.ts         # Express server implementation
│   │   └── workflow_factory.ts # Workflow creation and validation
│   └── tests/                # Test suites
├── shared/                    # Shared types and constants
└── package.json              # Root package.json for workspaces
```

## Quick Start

1. Build the server:
   ```bash
   npm run build:server
   ```

2. Start the development server:
   ```bash
   npm run dev:server
   ```

3. Run tests:
   ```bash
   npm run test:server
   ```

## Creating Workflows

Workflows are defined in JSON format and validated against a schema. Here's a basic example of a workflow:

```json
{
    "id": "search-summarize-workflow",
    "inputs": [
        {
            "valueId": "search.user-query",
            "parameterName": "searchQuery",
            "description": "User's search query to find content to summarize"
        }
    ],
    "outputs": [
        {
            "valueId": "summary.content",
            "parameterName": "summary",
            "description": "Summarized content from the search results"
        }
    ],
    "tasks": [
        {
            "id": "search-execution",
            "type": "SEARCH",
            "dependsOn": [],
            "inputs": [
                {
                    "valueId": "search.user-query",
                    "parameterName": "searchQuery",
                    "description": "Query to search for"
                }
            ],
            "outputs": [
                {
                    "valueId": "search.results",
                    "parameterName": "searchResults",
                    "description": "Search results to be summarized"
                }
            ]
        }
    ]
}
```

## AI Models and Providers

### OpenAI Models
- `OPENAI_GPT_4O` ("gpt-4o")
- `OPENAI_GPT_4O_MINI` ("gpt-4o-mini")
- `OPENAI_O1_PREVIEW` ("o1-preview")

### Google AI (Gemini) Models
- `GEMINI_PRO` ("gemini-pro")
- `GEMINI_2_FLASH` ("gemini-2.0-flash")
- `GEMINI_2_FLASH_THINKING` ("gemini-2.0-flash-thinking-exp-01-21")

## API Endpoints

- `GET /generate-blog`: Generate a blog post using AI workflow
- `GET /search`: Execute search operations with AI assistance

### Example Request
```bash
curl -X GET "http://localhost:3000/generate-blog?query=TypeScript%20Best%20Practices"
```

## Environment Variables

```env
# OpenAI Configuration
OPENAI_API_KEY=your_openai_key

# Google AI (Gemini) Configuration
GEMINI_API_KEY=your_gemini_api_key

# Search Configuration
GOOGLE_SEARCH_API_KEY=your_search_api_key
GOOGLE_SEARCH_ENGINE_ID=your_search_engine_id
```

## Development

### Prerequisites

- Node.js >= 14
- TypeScript
- Understanding of AI/LLM concepts

### Running in Development Mode

```bash
npm run dev
```

### Development Scripts

```bash
# Start development server with hot-reload
npm run dev

# Run tests
npm test

# Build for production
npm run build

# Start production server
npm start
```

## Troubleshooting

### Common Issues

1. **Schema Validation Errors**
   - Ensure workflow JSON matches the schema in `config/workflow-schema.json`
   - Check for missing required fields or invalid task types

2. **Task Dependency Errors**
   - Verify all dependent tasks exist in the workflow
   - Check that task dependencies are properly mapped

3. **Input/Output Mapping Errors**
   - Ensure all required task parameters have mappings
   - Use unique valueIds for parameter mappings

4. **Environment Issues**
   - Check `.env` file configuration
   - Monitor AI provider rate limits
   - Watch for memory usage with large workflows

## Project Roadmap

### Implemented Features
- ✅ Core workflow engine with type-safe task execution
- ✅ OpenAI and Google AI (Gemini) integration
- ✅ Google Custom Search integration
- ✅ JSON Schema validation for workflow definitions
- ✅ Basic RESTful API endpoints
- ✅ Development environment setup

### Next Steps
- ⚙️ UI
- ⚙️ more general API that takes in workflow as param
- ⚙️ logging throughout the process
- ⚙️ Streaming updates
- ⚙️ deployment
- ⚙️ AI workflow optimizer and builder
- ⚙️ additional tasks (e.g., code execution)
- ⚙️ backend persistence

### Down the Line
- 📋 Workflow templating system for common AI patterns
- 📋 Enhanced error handling and retry mechanisms
- 📋 Support for parallel task execution
- 📋 Task result caching layer
- 📋 Additional AI providers (Claude, Cohere)
- 📋 Web-based workflow designer interface
- 📋 Workflow monitoring and analytics
- 📋 Enhanced input/output validation
