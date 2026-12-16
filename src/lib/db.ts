import postgres from "postgres";

const url = process.env.DATABASE_URL ?? "postgres://sneakerx:sneakerx@127.0.0.1:5435/sneakerx";

// Next reloads modules in dev, so keep one connection pool on globalThis.
const store = globalThis as unknown as { sql?: ReturnType<typeof postgres> };
export const sql = (store.sql ??= postgres(url));
