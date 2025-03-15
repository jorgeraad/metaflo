import "dotenv/config";
import { ApolloServer } from "@apollo/server";
import { startStandaloneServer } from "@apollo/server/standalone";
import { readFileSync } from "fs";
import * as path from "path";
import { resolvers } from "./graphql/resolvers";
import { serviceManager } from "./services/service_manager";

// Define Context interface locally since it's not exported from generated/graphql
export interface Context {
  // Add auth and other context here later
}

const typeDefs = readFileSync(path.join(__dirname, "schema.graphql"), "utf-8");

async function startServer() {
  // Initialize services before starting the server
  await serviceManager.initialize();

  const server = new ApolloServer<Context>({
    typeDefs,
    resolvers,
    formatError: (formattedError, error) => {
      // Log all GraphQL errors with a distinct prefix for easy filtering
      console.error("🔴 [GraphQL Error]", formattedError);

      // Log additional details if available
      if (formattedError.extensions?.code) {
        console.error(
          `🔴 [GraphQL Error Code]: ${formattedError.extensions.code}`
        );
      }

      if (formattedError.extensions?.stacktrace) {
        console.error(
          "🔴 [GraphQL Error Stack]:",
          formattedError.extensions.stacktrace
        );
      }

      // Return the formatted error to the client
      return formattedError;
    },
    plugins: [
      {
        async requestDidStart({ request, operationName }) {
          const timestamp = new Date().toISOString();
          console.log(
            `[${timestamp}] ${request.operationName || "query"} - ${operationName || "anonymous"}`
          );

          // Return handlers for the response lifecycle events
          return {
            // Log request details for better debugging
            async didResolveOperation({ request, document, operation }) {
              console.log(
                `📝 [GraphQL Operation] ${operation} - ${operationName || "anonymous"}`
              );

              // Log variables (sanitized for security)
              if (request.variables) {
                try {
                  // Sanitize sensitive data if needed
                  const sanitizedVars = { ...request.variables };
                  // sanitizedVars.password = sanitizedVars.password ? "********" : undefined;
                  console.log(
                    `📝 [GraphQL Variables] ${JSON.stringify(sanitizedVars, null, 2)}`
                  );
                } catch (e) {
                  console.log(
                    `📝 [GraphQL Variables] Unable to stringify variables: ${e}`
                  );
                }
              }
            },

            // Log parsing errors (syntax errors in the GraphQL query)
            async didEncounterErrors({ errors }) {
              errors.forEach((error) => {
                console.error("🔴 [GraphQL Error]", error);

                // Log the error details with proper stack trace if available
                if (error.extensions?.stacktrace) {
                  console.error(
                    "🔴 [GraphQL Error Stack]:",
                    error.extensions.stacktrace
                  );
                }

                // Log the operation path where the error occurred
                if (error.path) {
                  console.error("🔴 [GraphQL Error Path]:", error.path);
                }

                // Log validation errors with more details
                if (error.extensions?.code === "BAD_USER_INPUT") {
                  console.error(
                    "🔴 [GraphQL Validation Error] Invalid input:",
                    error.message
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
                console.error(
                  `🔴 [GraphQL Response] Contains ${response.body.singleResult.errors.length} errors`
                );
              } else {
                console.log(`✅ [GraphQL Response] Success`);
              }
            },
          };
        },
      },
    ],
  });

  const { url } = await startStandaloneServer(server, {
    listen: { port: 3000 },
    context: async () => ({}),
  });

  console.log(`🚀 Server ready at ${url}`);
}

startServer();
