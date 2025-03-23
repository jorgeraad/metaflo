# CLAUDE.md - Metaflo AI Workflow Engine

## Commands

### Server (packages/server)
- Build: `cd packages/server && npm run build`
- Development: `cd packages/server && npm run dev`
- Debug: `cd packages/server && npm run debug`
- Test: `cd packages/server && npm test`
- Test specific file: `cd packages/server && npx jest path/to/file.test.ts`
- Test specific pattern: `cd packages/server && npx jest -t "test name pattern"`
- Database: `cd packages/server && npm run db:generate`, `npm run db:push`

### Client (packages/client)
- Build: `cd packages/client && npm run build`
- Development: `cd packages/client && npm run dev`
- Start: `cd packages/client && npm run start`
- Lint: `cd packages/client && npm run lint`

## Code Style Guidelines

### Server (packages/server)
- **Naming**: camelCase for variables/functions, PascalCase for classes/interfaces, snake_case for files
- **Types**: Explicit TypeScript types, interfaces often with "I" prefix
- **Error Handling**: Try/catch blocks, errors propagated with meaningful messages
- **Testing**: Jest with describe/it, mocking dependencies, beforeEach/afterEach hooks

### Client (packages/client)
- **Naming**: camelCase for variables/functions, PascalCase for components/interfaces, PascalCase for component files
- **React**: Functional components with hooks, component directories with index.ts exports
- **CSS**: Component-scoped CSS files (.css alongside .tsx)
- **Types**: Props interfaces with "Props" suffix, explicit return types

### Common
- **Formatting**: 2-space indentation, single quotes, semicolons
- **Imports**: Group external imports first, then local, destructured when multiple
- **Functions**: Arrow functions for callbacks, async/await for asynchronous code
- **Documentation**: Clean, self-documenting code, JSDoc where needed