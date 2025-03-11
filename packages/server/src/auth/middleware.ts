import { createClient } from "@openauthjs/openauth/client";

/**
 * Auth client for verifying tokens.
 */
const authClient = createClient({
  clientID: "metaflo-server",
  // In production, this would use Resource.MetafloAuth.url
  issuer: process.env.AUTH_URL || "http://localhost:3000/auth",
});

/**
 * Subject schema for user data.
 */
const subjects = { user: ["id", "email", "name"] };

/**
 * User interface representing authenticated user data.
 */
export interface AuthUser {
  id: string;
  email: string;
  name: string;
}

/**
 * Context interface for GraphQL resolvers.
 */
export interface AuthContext {
  user: AuthUser | null;
  isAuthenticated: boolean;
}

/**
 * Authentication middleware for Apollo Server.
 * Verifies the access token and adds user data to the GraphQL context.
 *
 * @param req - The HTTP request object
 * @returns Auth context with user data if authenticated
 */
export async function authMiddleware(req: any): Promise<AuthContext> {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return { user: null, isAuthenticated: false };
  }

  const token = authHeader.split(" ")[1];

  try {
    // Using any here to bypass type checking in this example
    const verified = await authClient.verify(subjects as any, token);

    if (verified.err) {
      console.error("Token verification error:", verified.err);
      return { user: null, isAuthenticated: false };
    }

    // Make sure we have a subject property before trying to access it
    if (verified.subject?.type === "user" && verified.subject.properties) {
      const properties = verified.subject.properties as any;

      const user: AuthUser = {
        id: properties.id || "unknown",
        email: properties.email || "user@example.com",
        name: properties.name || "User",
      };

      return {
        user,
        isAuthenticated: true,
      };
    }

    return { user: null, isAuthenticated: false };
  } catch (error) {
    console.error("Authentication error:", error);
    return { user: null, isAuthenticated: false };
  }
}

/**
 * Helper function to require authentication for a resolver.
 * Use this as a wrapper for resolvers that require authentication.
 *
 * @param resolver - The GraphQL resolver function
 * @returns The resolver with authentication check
 */
export function requireAuth(resolver: Function) {
  return (parent: any, args: any, context: AuthContext, info: any) => {
    if (!context.isAuthenticated || !context.user) {
      throw new Error("Authentication required");
    }

    return resolver(parent, args, context, info);
  };
}
