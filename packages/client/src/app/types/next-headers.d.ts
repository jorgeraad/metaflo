// Type definitions for Next.js headers
// This helps resolve the type issues with headers() in Next.js

import { ReadonlyHeaders } from "next/dist/server/web/spec-extension/adapters/headers";

declare module "next/headers" {
  /**
   * Returns the incoming request headers.
   * Note that the returned headers are not modifiable.
   *
   * @see https://nextjs.org/docs/app/api-reference/functions/headers
   */
  export function headers(): {
    // Read methods from Headers API
    get(name: string): string | null;
    has(name: string): boolean;
    entries(): IterableIterator<[string, string]>;
    keys(): IterableIterator<string>;
    values(): IterableIterator<string>;
    forEach(callback: (value: string, key: string) => void): void;
  };
}
