import postgres from "postgres";
import { databaseUrl } from "./config";

// Next reloads modules in dev, so keep one connection pool on globalThis.
const store = globalThis as unknown as { sql?: ReturnType<typeof postgres> };
export const sql = (store.sql ??= postgres(databaseUrl, { max: 5, idle_timeout: 20 }));
