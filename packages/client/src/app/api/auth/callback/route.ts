import { NextRequest, NextResponse } from "next/server";
import { client, setTokens } from "@/app/auth/client";

/**
 * Handle OAuth callback from authentication providers.
 * This route receives the authorization code from the provider,
 * exchanges it for tokens, and sets the tokens in cookies.
 */
export async function GET(req: NextRequest) {
  try {
    // Extract the URL and authorization code
    const url = new URL(req.url);
    const code = url.searchParams.get("code");

    // If there is no authorization code, the auth flow failed
    if (!code) {
      console.error("No authorization code provided");
      return NextResponse.redirect(`${url.origin}/?error=no_code`);
    }

    // Exchange the code for tokens with the auth server
    const exchanged = await client.exchange(
      code,
      `${url.origin}/api/auth/callback`
    );

    // If token exchange failed, redirect with an error
    if (exchanged.err) {
      console.error("Token exchange error:", exchanged.err);
      return NextResponse.redirect(`${url.origin}/?error=exchange_failed`);
    }

    // Store the tokens in cookies
    await setTokens(exchanged.tokens.access, exchanged.tokens.refresh);

    // Redirect to the home page or previous location
    // In a real implementation, you might want to redirect to a previously stored URL
    return NextResponse.redirect(`${url.origin}/`);
  } catch (error) {
    // Log the error and redirect to home with an error parameter
    console.error("Callback error:", error);
    return NextResponse.redirect(`${req.nextUrl.origin}/?error=callback_error`);
  }
}
