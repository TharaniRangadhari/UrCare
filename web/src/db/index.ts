// Database connection. Server-side only.
import "server-only";
import { openDb } from "./open";

export const db = openDb();
export * as schema from "./schema";
