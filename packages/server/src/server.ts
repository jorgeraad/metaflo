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
    plugins: [
      {
        async requestDidStart({ request, operationName }) {
          const timestamp = new Date().toISOString();
          console.log(
            `[${timestamp}] ${request.operationName || "query"} - ${operationName || "anonymous"}`
          );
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
