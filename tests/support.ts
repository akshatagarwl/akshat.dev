import type { Locator } from '@playwright/test';

/** Narrows a value a test needs to exist, failing loudly instead of asserting it away. */
export function defined<T>(value: T | null | undefined, what = 'value'): T {
  if (value === null || value === undefined) throw new Error(`Expected ${what} to exist.`);
  return value;
}

/** The element's bounding box; fails when the element is not rendered. */
export async function boxOf(locator: Locator) {
  return defined(await locator.boundingBox(), 'a bounding box');
}
