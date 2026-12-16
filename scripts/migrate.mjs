// Applies each new db/*.sql file once, in name order. Safe to rerun.
import { readdir, readFile } from "node:fs/promises";
import postgres from "postgres";

const sql = postgres(process.env.DATABASE_URL ?? "postgres://sneakerx:sneakerx@127.0.0.1:5435/sneakerx", { onnotice: () => {} });
const dir = new URL("../db/", import.meta.url);
await sql`create table if not exists migrations (name text primary key)`;
for (const name of (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort()) {
  await sql.begin(async (tx) => {
    const [isNew] = await tx`insert into migrations (name) values (${name}) on conflict do nothing returning name`;
    if (!isNew) return;
    await tx.unsafe(await readFile(new URL(name, dir), "utf8"));
    console.log(`Applied ${name}`);
  });
}
await sql.end();
