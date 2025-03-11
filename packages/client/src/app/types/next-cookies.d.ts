// Type definitions for Next.js cookies
// This helps resolve the type issues with cookies() in Next.js

import { ReadonlyRequestCookies } from "next/dist/server/web/spec-extension/cookies";

declare module "next/headers" {
  /**
   * Returns an interface to read and manipulate cookies for the current request.
   * These cookies are not sent to the browser.
   * This is a wrapper around Web standard APIs that makes cookies stricter and more secure.
   *
   * @see https://nextjs.org/docs/app/api-reference/functions/cookies
   */
  export function cookies(): {
    // Read methods
    get: ReadonlyRequestCookies["get"];
    getAll: ReadonlyRequestCookies["getAll"];
    has: ReadonlyRequestCookies["has"];

    // Write methods (simplified for compatibility)
    set(name: string, value: string): void;
    delete(name: string): void;
  };
}
