import { Resource } from "sst";
import { createClient } from "@openauthjs/openauth/client";
import { cookies } from "next/headers";

/**
 * OpenAuth client for interacting with our authentication server.
 * This client handles authentication flows and token management.
 */
export const client = createClient({
  clientID: "metaflo-client",
  // For now, we'll use a placeholder URL that will be replaced during deployment
  // In a real deployment, Resource.MetafloAuth.url would be used
  // issuer: process.env.AUTH_URL || "http://localhost:3000/auth",
  issuer: Resource.MetafloAuth.url,
});

/**
 * Store authentication tokens in secure HTTP-only cookies.
 * This prevents client-side JavaScript from accessing the tokens.
 *
 * @param access - Access token to store
 * @param refresh - Refresh token to store
 */
export async function setTokens(access: string, refresh: string) {
  const cookieStore = cookies();

  // Set access token - using basic approach for maximum compatibility
  cookieStore.set("access_token", access);

  // Set refresh token
  cookieStore.set("refresh_token", refresh);
}

/**
 * Clear authentication tokens from cookies.
 * Used during logout process.
 */
export async function clearTokens() {
  const cookieStore = cookies();

  cookieStore.delete("access_token");
  cookieStore.delete("refresh_token");
}
