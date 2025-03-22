/**
 * Utilities for working with workflow configurations
 */

/**
 * Checks if a value is a reference (string starting with $)
 * @param value The value to check
 * @returns True if the value is a reference, false otherwise
 */
export function isReference(value: any): boolean {
  return typeof value === "string" && value.startsWith("$");
}

/**
 * Extracts the reference path from a reference string
 * @param reference The reference string (with $ prefix)
 * @returns The reference path without the $ prefix
 */
export function extractReferencePath(reference: string): string {
  return reference.substring(1);
}
