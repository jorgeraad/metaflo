import { handle } from "hono/aws-lambda";
import { issuer } from "@openauthjs/openauth";
import { subjects } from "./subjects.js";
import { GoogleProvider } from "./providers/google.js";

/**
 * User database interface.
 * In a real implementation, this would interface with your database.
 */
interface UserRecord {
  id: string;
  email: string;
  name: string;
  providerId: string;
  provider: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Get or create a user based on provider information.
 * This is a placeholder implementation that would be replaced with
 * actual database operations in a production environment.
 */
async function getOrCreateUser(
  provider: string,
  providerData: any
): Promise<UserRecord> {
  // Extract relevant information, providing defaults for safety
  const email = providerData.email || "user@example.com";
  const name = providerData.name || "User";
  const subId = providerData.sub || providerData.id || "unknown";

  // In production: Look up user by email or provider ID in your database
  // For now, we'll simulate a user record with a static ID
  const userId = `user_${hashString(email)}`;

  return {
    id: userId,
    email,
    name,
    providerId: subId,
    provider,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Simple hash function to create an ID from a string
 */
function hashString(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return Math.abs(hash).toString(16).substring(0, 10);
}

// Create the OpenAuth issuer
const app = issuer({
  subjects,
  // In development, allow all requests. In production, implement proper security.
  allow: async () => true,
  providers: {
    google: GoogleProvider(),
    // Additional providers can be added here
  },
  success: async (ctx: any, value: any) => {
    if (value.provider === "google") {
      // Extract user information - for any provider, we'll need to adapt this
      // We're using 'any' type since we don't know the exact structure
      const user = await getOrCreateUser("google", {
        // Use optional chaining and fallbacks to safely extract values
        email: value?.email || "user@example.com",
        name: value?.name || "User",
        sub: value?.sub || "unknown",
      });

      // Use a type assertion to avoid TypeScript issues
      return ctx.subject("user", {
        id: user.id,
        email: user.email,
        name: user.name,
      } as any);
    }

    throw new Error(`Unsupported provider: ${value.provider}`);
  },
});

// Export the Lambda handler
export const handler = handle(app);
