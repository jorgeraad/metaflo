"use server";

import { redirect } from "next/navigation";
import { headers, cookies } from "next/headers";
import { client, setTokens, clearTokens } from "./client";

// Import subjects directly defining the structure here
// This mirrors the structure in packages/auth/subjects.ts
const subjects = { user: ["id", "email", "name"] };

// User interface
interface SubjectType {
  user: {
    id: string;
    email: string;
    name: string;
  };
}

/**
 * Check if the user is authenticated and return their user data.
 * This can be used in server components to verify authentication.
 *
 * @returns The authenticated user or false if not authenticated
 */
export async function auth() {
  const cookieStore = await cookies();

  // Get both tokens from cookies
  const accessToken = await cookieStore.get("access_token");
  const refreshToken = await cookieStore.get("refresh_token");

  // If no access token is present, the user is not authenticated
  if (!accessToken) {
    return false;
  }

  try {
    // Verify the tokens with the auth server
    // Use any type to bypass TypeScript issues with the OpenAuth types
    const verified = await client.verify(subjects as any, accessToken.value, {
      refresh: refreshToken?.value,
    });

    // If there was an error verifying the token, authentication failed
    if (verified.err) {
      console.error("Token verification error:", verified.err);
      return false;
    }

    // If new tokens were issued (token rotation), update the cookies
    if (verified.tokens) {
      await setTokens(verified.tokens.access, verified.tokens.refresh);
    }

    // Return the user information from the verified token
    return verified.subject;
  } catch (error) {
    console.error("Authentication verification error:", error);
    return false;
  }
}

/**
 * Start the authentication flow with Google.
 * Redirects the user to the Google login page.
 */
export async function loginWithGoogle() {
  try {
    // Get the current host to construct the callback URL
    const headersList = headers();
    const host = headersList.get("host") || "";
    const protocol = host.includes("localhost") ? "http" : "https";
    const redirectUrl = `${protocol}://${host}/api/auth/callback`;

    // Start the authentication flow
    // Use 'as any' to bypass type checking issues with the OpenAuth types
    const { url } = await client.authorize(redirectUrl, "google" as any);

    // Redirect to the authentication provider
    redirect(url);
  } catch (error) {
    console.error("Login error:", error);
    // Redirect to error page or home with error param
    redirect("/?error=login_failed");
  }
}

/**
 * Log the user out by clearing their session.
 * Redirects to the home page after logout.
 */
export async function logout() {
  // Clear the authentication cookies
  await clearTokens();

  // Redirect to the home page
  redirect("/");
}
