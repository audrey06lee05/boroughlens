/**
 * storage.ts
 * Safe helpers for reading and writing JSON in localStorage. Loaded data is
 * validated with a Zod schema; anything invalid or unreadable is discarded.
 * Failures never throw, because remembering inputs is a nice-to-have.
 */

import type { z } from "zod";

export function loadJSON<T>(key: string, schema: z.ZodType<T>): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return null;
    const parsed = schema.safeParse(JSON.parse(raw));
    if (!parsed.success) {
      localStorage.removeItem(key);
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
}

export function saveJSON(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage full or blocked: the calculator still works, it just won't remember
  }
}
