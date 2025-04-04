import "dotenv/config";
import { ApolloServer } from "@apollo/server";
import { startStandaloneServer } from "@apollo/server/standalone";
import { readFileSync } from "fs";
import * as path from "path";
import { resolvers } from "./graphql/resolvers";
import { getServiceManager, ServiceManager } from "./services/service_manager";
import logger from "./lib/logger";

// Create component logger
const serverLogger = logger.child({ component: "Server" });

// Define Context interface locally since it's not exported from generated/graphql
export interface Context {
  services: ServiceManager;
}

const typeDefs = readFileSync(path.join(__dirname, "schema.graphql"), "utf-8");

async function startServer() {
  // Initialize the service manager before starting the server
  let serviceManager: ServiceManager;
  try {
    serverLogger.info("Initializing ServiceManager...");
    serviceManager = await getServiceManager();
    serverLogger.info("ServiceManager initialized successfully");
  } catch (error) {
    serverLogger.error({ error }, "Failed to initialize ServiceManager");
    throw error;
  }

  const server = new ApolloServer<Context>({
    typeDefs,
    resolvers,
    formatError: (formattedError, error) => {
      // Log all GraphQL errors with a distinct prefix for easy filtering
      serverLogger.error({ error: formattedError }, "🔴 [GraphQL Error]");

      // Log additional details if available
      if (formattedError.extensions?.code) {
        serverLogger.error(
          { code: formattedError.extensions.code },
          "🔴 [GraphQL Error Code]"
        );
      }

      if (formattedError.extensions?.stacktrace) {
        serverLogger.error(
          { stacktrace: formattedError.extensions.stacktrace },
          "🔴 [GraphQL Error Stack]"
        );
      }

      // Return the formatted error to the client
      return formattedError;
    },
    plugins: [
      {
        async requestDidStart({ request, operationName }) {
          const timestamp = new Date().toISOString();
          serverLogger.info(
            {
              timestamp,
              operation: request.operationName || "query",
              operationName: operationName || "anonymous",
            },
            `[${timestamp}] ${request.operationName || "query"} - ${operationName || "anonymous"}`
          );

          // Return handlers for the response lifecycle events
          return {
            // Log request details for better debugging
            async didResolveOperation({ request, document, operation }) {
              serverLogger.debug(
                { operation, operationName: operationName || "anonymous" },
                `📝 [GraphQL Operation] ${operation} - ${operationName || "anonymous"}`
              );

              // Log variables (sanitized for security)
              if (request.variables) {
                try {
                  // Sanitize sensitive data if needed
                  const sanitizedVars = { ...request.variables };
                  // sanitizedVars.password = sanitizedVars.password ? "********" : undefined;
                  serverLogger.debug(
                    { variables: sanitizedVars },
                    "📝 [GraphQL Variables]"
                  );
                } catch (e) {
                  serverLogger.warn(
                    { error: e },
                    "📝 [GraphQL Variables] Unable to stringify variables"
                  );
                }
              }
            },

            // Log parsing errors (syntax errors in the GraphQL query)
            async didEncounterErrors({ errors }) {
              errors.forEach((error) => {
                serverLogger.error({ error }, "🔴 [GraphQL Error]");

                // Log the error details with proper stack trace if available
                if (error.extensions?.stacktrace) {
                  serverLogger.error(
                    { stacktrace: error.extensions.stacktrace },
                    "🔴 [GraphQL Error Stack]"
                  );
                }

                // Log the operation path where the error occurred
                if (error.path) {
                  serverLogger.error(
                    { path: error.path },
                    "🔴 [GraphQL Error Path]"
                  );
                }

                // Log validation errors with more details
                if (error.extensions?.code === "BAD_USER_INPUT") {
                  serverLogger.error(
                    { message: error.message },
                    "🔴 [GraphQL Validation Error] Invalid input"
                  );
                }
              });
            },

            // Log response details
            async willSendResponse({ response }) {
              if (
                response.body.kind === "single" &&
                response.body.singleResult.errors
              ) {
                serverLogger.error(
                  { errorCount: response.body.singleResult.errors.length },
                  `🔴 [GraphQL Response] Contains ${response.body.singleResult.errors.length} errors`
                );
              } else {
                serverLogger.info("✅ [GraphQL Response] Success");
              }
            },
          };
        },
      },
    ],
  });

  const { url } = await startStandaloneServer(server, {
    listen: { port: 3000 },
    context: async () => ({
      services: serviceManager,
    }),
  });

  serverLogger.info({ url }, `🚀 Server ready at ${url}`);
}

startServer();
