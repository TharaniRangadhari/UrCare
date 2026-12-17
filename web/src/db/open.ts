import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import * as schema from "./schema";

// The database is a single file, git-ignored. Override with DATABASE_FILE.
export const DB_FILE = process.env.DATABASE_FILE
  ? path.resolve(/*turbopackIgnore: true*/ process.env.DATABASE_FILE)
  : path.join(process.cwd(), "data", "urcare.db");

export function openDb() {
  fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
  const sqlite = new Database(DB_FILE);
  sqlite.pragma("journal_mode = WAL"); // better concurrent reads
  sqlite.pragma("foreign_keys = ON");
  return drizzle(sqlite, { schema });
}

export type Db = ReturnType<typeof openDb>;
