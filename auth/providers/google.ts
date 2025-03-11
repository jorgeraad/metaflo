import { GoogleProvider as OpenAuthGoogleProvider } from "@openauthjs/openauth/provider/google";

/**
 * Configure the Google authentication provider.
 *
 * @returns Configured Google provider for OpenAuth
 */
export const GoogleProvider = () => {
  // Validate required environment variables
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    console.warn(
      "Missing Google OAuth credentials. Authentication will not work properly."
    );
  }

  return OpenAuthGoogleProvider({
    clientID: clientId || "",
    clientSecret: clientSecret || "",
    scopes: ["profile", "email"],
  });
};
