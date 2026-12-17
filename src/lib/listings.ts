import "server-only";
import type postgres from "postgres";
import { z } from "zod";
import { BRANDS } from "./brands";
import { CONDITION_KEYS, type Condition, type View } from "./catalog";
import { settleExpired } from "./checkout";
import { sql } from "./db";

// "held" while someone is paying, "off" when the seller took it off sale.
export type PairStatus = "active" | "held" | "sold" | "off";

export type ListingCard = {
  id: string;
  brand: string;
  model: string;
  size_us: string;
  price: number;
  condition: Condition;
  status: PairStatus;
  cover: string;
  cutout: string | null;
  has_3d: boolean;
  has_orders: boolean;
};

export type ListingDetail = Omit<ListingCard, "cover" | "cutout" | "has_3d" | "has_orders"> & {
  description: string;
  seller_id: string;
  seller_name: string;
  seller_email: string;
  photos: { view: View; file: string }[];
  ai_condition: Condition | null;
  defects: { id: string; view: View; note: string; source: "seller" | "ai" | "ai_disputed" }[];
};

// A malformed filter in the URL is ignored rather than treated as an error.
const filtersSchema = z.object({
  q: z.string().trim().max(80).catch(""),
  brand: z.string().catch(""),
  size: z.coerce.number().positive().max(99).optional().catch(undefined),
  condition: z.enum(CONDITION_KEYS).optional().catch(undefined),
  max: z.coerce.number().int().positive().max(2_000_000_000).optional().catch(undefined),
  page: z.coerce.number().int().positive().max(10_000).catch(1),
});
export type Filters = z.infer<typeof filtersSchema>;
export const parseFilters = (input: unknown): Filters => filtersSchema.parse(input);

const status = sql`coalesce((select reason from taken_pairs t where t.listing_id = l.id), l.status) as status`;
const onSale = sql`l.status = 'active' and not exists (select 1 from taken_pairs t where t.listing_id = l.id)`;

const card = sql`
  l.id, l.brand, l.model, l.size_us, l.price, l.condition, ${status}, l.cutout,
  exists (select 1 from orders o where o.listing_id = l.id) as has_orders,
  (select file from photos p where p.listing_id = l.id and p.view = 'right') as cover,
  exists (select 1 from models_3d m where m.listing_id = l.id and m.status = 'ready') as has_3d`;

export const PAGE_SIZE = 60;

/** One page of pairs. Each row carries the total number of matches. */
export function searchListings(f: Filters) {
  const words = f.q.split(/\s+/).filter(Boolean).map((w) => `%${w.replace(/[\\%_]/g, "\\$&")}%`);
  return sql<(ListingCard & { total: number })[]>`
    select ${card}, count(*) over ()::int as total from listings l
    where ${onSale}
      ${words.length ? sql`and (l.brand || ' ' || l.model) ilike all (${words}::text[])` : sql``}
      ${f.brand ? sql`and l.brand = ${f.brand}` : sql``}
      ${f.size ? sql`and l.size_us = ${f.size}` : sql``}
      ${f.condition ? sql`and l.condition = ${f.condition}` : sql``}
      ${f.max ? sql`and l.price <= ${f.max}` : sql``}
    order by l.created_at desc, l.id limit ${PAGE_SIZE} offset ${(f.page - 1) * PAGE_SIZE}`;
}

export type Featured = ListingCard & { model_url: string; is_sample: boolean };

/** The newest pair with a 3D model. A pair's own model wins over the sample shoe. */
export async function featuredListing(): Promise<Featured | null> {
  const [row] = await sql<Featured[]>`
    select ${card}, m.url as model_url, m.is_sample
    from listings l join models_3d m on m.listing_id = l.id
    where ${onSale} and m.status = 'ready'
    order by m.is_sample, l.created_at desc limit 1`;
  return row ?? null;
}

export async function filterOptions() {
  const rows = await sql<{ brand: string; size_us: string }[]>`
    select distinct l.brand, l.size_us from listings l where ${onSale}`;
  return {
    brands: [...new Set(rows.map((r) => r.brand))].sort(),
    sizes: [...new Set(rows.map((r) => Number(r.size_us)))].sort((a, b) => a - b),
  };
}

/** How many pairs each brand has for sale. Known brands stay listed at zero, and brands sellers typed themselves come last. */
export async function brandCounts() {
  const rows = await sql<{ brand: string; pairs: number }[]>`
    select l.brand, count(*)::int as pairs from listings l where ${onSale} group by l.brand order by l.brand`;
  const pairs = new Map(rows.map((r) => [r.brand, r.pairs]));
  const known = BRANDS.map((b) => ({ ...b, pairs: pairs.get(b.name) ?? 0 }));
  const others = rows.filter((r) => !BRANDS.some((b) => b.name === r.brand)).map((r) => ({ name: r.brand, logo: undefined, pairs: r.pairs }));
  return [...known.filter((b) => b.pairs), ...known.filter((b) => !b.pairs), ...others];
}
export type BrandCount = Awaited<ReturnType<typeof brandCounts>>[number];

export const savedListings = (userId: string) => sql<ListingCard[]>`
  select ${card} from listings l join saved s on s.listing_id = l.id where s.user_id = ${userId} order by s.created_at desc`;

export const sellerListings = (sellerId: string) => sql<ListingCard[]>`
  select ${card} from listings l where l.seller_id = ${sellerId} order by l.created_at desc`;

export type CartPair = {
  id: string;
  title: string;
  state: "available" | "own" | "gone";
  price: number;
  size_us: string;
  condition: Condition | null;
  cover: string | null;
};

/** Answers for every id, in the same order, also when the pair no longer exists. */
export async function cartPairs(ids: string[], buyerId?: string): Promise<CartPair[]> {
  const known = ids.filter((id) => z.uuid().safeParse(id).success);
  const rows = await sql<(ListingCard & { seller_id: string; mine: boolean })[]>`
    select ${card}, l.seller_id,
      exists (select 1 from taken_pairs t where t.listing_id = l.id and t.reason = 'held' and t.buyer_id = ${buyerId ?? null}) as mine
    from listings l where l.id = any(${known}::uuid[])`;
  return ids.map((id) => {
    const row = rows.find((r) => r.id === id);
    if (!row) return { id, title: "A pair that was removed", state: "gone", price: 0, size_us: "", condition: null, cover: null };
    // A pair this buyer is already paying for is still theirs to pay for.
    const state = row.seller_id === buyerId ? "own" : row.status === "active" || row.mine ? "available" : "gone";
    return { id, title: `${row.brand} ${row.model}`, state, price: row.price, size_us: row.size_us, condition: row.condition, cover: row.cutout ?? row.cover };
  });
}

export async function getListing(id: string): Promise<ListingDetail | null> {
  if (!z.uuid().safeParse(id).success) return null;
  const [row] = await sql<Omit<ListingDetail, "photos" | "defects">[]>`
    select l.id, l.brand, l.model, l.size_us, l.price, l.condition, ${status}, l.description, l.ai_condition,
           l.seller_id, u.name as seller_name, u.email as seller_email
    from listings l join users u on u.id = l.seller_id where l.id = ${id}`;
  if (!row) return null;
  const [photos, defects] = await Promise.all([
    sql<ListingDetail["photos"]>`select view, file from photos where listing_id = ${id}
      order by array_position(array['right', 'front', 'left', 'back'], view)`,
    sql<ListingDetail["defects"]>`select id, view, note, source from defects where listing_id = ${id} order by source = 'ai_disputed', source = 'seller'`,
  ]);
  return { ...row, photos: [...photos], defects: [...defects] };
}

/** Changes a seller's own listing, but never while someone is paying for it or after it's sold. */
export async function changeListing(id: string, sellerId: string, change: (tx: postgres.TransactionSql) => Promise<unknown>): Promise<boolean> {
  await settleExpired([id]);
  return sql.begin(async (tx) => {
    const [own] = await tx`select 1 from listings where id = ${id} and seller_id = ${sellerId} for update`;
    const [live] = await tx`select 1 from orders where listing_id = ${id} and status in ('held', 'paid', 'shipped', 'received')`;
    if (!own || live) return false;
    await change(tx);
    return true;
  });
}
