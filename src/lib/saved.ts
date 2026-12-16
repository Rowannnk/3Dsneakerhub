import "server-only";
import { cache } from "react";
import { currentUser } from "./auth";
import { sql } from "./db";

/** The pairs this visitor saved. Read once per page, however many cards ask. */
export const savedIds = cache(async () => {
  const user = await currentUser();
  if (!user) return new Set<string>();
  const rows = await sql<{ listing_id: string }[]>`select listing_id from saved where user_id = ${user.id}`;
  return new Set(rows.map((r) => r.listing_id));
});

export const setSaved = (userId: string, listingId: string, save: boolean) =>
  save
    ? sql`insert into saved (user_id, listing_id) select ${userId}, id from listings where id = ${listingId} on conflict do nothing`
    : sql`delete from saved where user_id = ${userId} and listing_id = ${listingId}`;
