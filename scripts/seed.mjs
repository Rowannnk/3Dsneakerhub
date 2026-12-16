// Adds a demo seller with three sample listings. Safe to rerun: it replaces only the sample listings.
import { randomBytes, randomUUID, scryptSync } from "node:crypto";
import { readFile } from "node:fs/promises";
import postgres from "postgres";
import { databaseUrl } from "../src/lib/config.ts";
import { saveCutout } from "../src/lib/cutout.ts";
import { deleteFiles, putFile } from "../src/lib/storage.ts";

const EMAIL = "demo@sneakerx.test";
const isLocal = ["127.0.0.1", "localhost"].includes(new URL(databaseUrl).hostname);
// The local password is in this public file, so a live site needs its own.
const PASSWORD = process.env.DEMO_PASSWORD ?? (isLocal ? "sneakerx-demo" : null);
if (!PASSWORD) throw new Error("Set DEMO_PASSWORD before seeding a database that isn't on this computer.");
const sql = postgres(databaseUrl);

const listings = [
  { look: "beach", model: "Runner Beach", size_us: 9.5, price_thb: 2400, condition: "very_good", wear: [["front", "Light creasing across the toe"]], model3d: true },
  { look: "midnight", model: "Runner Midnight", size_us: 8, price_thb: 3100, condition: "like_new", wear: [], model3d: false },
  { look: "street", model: "Runner Street", size_us: 11, price_thb: 1500, condition: "worn", wear: [["right", "Scuffs along the midsole"], ["back", "Heel edge worn down"]], model3d: false },
];

const old = await sql`
  with mine as (select l.id from listings l join users u on u.id = l.seller_id where u.email = ${EMAIL} and l.brand = 'Sample')
  select file from photos where listing_id in (select id from mine)
  union all select cutout from listings where id in (select id from mine) and cutout is not null
  union all select replace(url, '/files/', '') from models_3d where listing_id in (select id from mine) and url like '/files/%'`;

await sql.begin(async (tx) => {
  const salt = randomBytes(16).toString("hex");
  const hash = `${salt}:${scryptSync(PASSWORD, salt, 64).toString("hex")}`;
  const [seller] = await tx`insert into users (email, name, password_hash) values (${EMAIL}, 'Demo seller', ${hash})
    on conflict (email) do update set password_hash = excluded.password_hash returning id`;
  await tx`delete from listings where seller_id = ${seller.id} and brand = 'Sample'`;
  for (const { look, wear, model3d, ...fields } of listings) {
    const [row] = await tx`insert into listings ${tx({ ...fields, brand: "Sample", seller_id: seller.id, description: "Sample listing with made-up details." })} returning id`;
    for (const view of ["front", "left", "back", "right"]) {
      const file = `${randomUUID()}.jpg`;
      await putFile(file, await readFile(new URL(`../seed/${look}-${view}.jpg`, import.meta.url)), "image/jpeg");
      await tx`insert into photos ${tx({ listing_id: row.id, view, file })}`;
    }
    for (const [view, note] of wear) await tx`insert into defects ${tx({ listing_id: row.id, view, note })}`;
    if (model3d) await tx`insert into models_3d (listing_id, status, url, is_sample) values (${row.id}, 'ready', '/samples/shoe.glb', true)`;
  }
});
await deleteFiles(old.map(({ file }) => file));
// Every pair without a cut-out gets one, not only the samples.
for (const { id } of await sql`select id from listings where cutout is null`) await saveCutout(sql, id);
await sql.end();
console.log(`Added ${listings.length} sample listings. Demo seller: ${EMAIL}${isLocal ? ` / ${PASSWORD}` : ""}`);
