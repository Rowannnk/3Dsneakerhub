import "server-only";
import { z } from "zod";
import { BRANDS } from "./brands";
import { CONDITION_KEYS, type Condition, type View } from "./catalog";
import { sql } from "./db";

export type ListingCard = {
  id: string;
  brand: string;
  model: string;
  size_us: string;
  price_thb: number;
  condition: Condition;
  status: "active" | "sold";
  cover: string;
  cutout: string | null;
  has_3d: boolean;
};

export type ListingDetail = Omit<ListingCard, "cover" | "cutout" | "has_3d"> & {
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
});
export type Filters = z.infer<typeof filtersSchema>;
export const parseFilters = (input: unknown): Filters => filtersSchema.parse(input);

const card = sql`
  l.id, l.brand, l.model, l.size_us, l.price_thb, l.condition, l.status, l.cutout,
  (select file from photos p where p.listing_id = l.id and p.view = 'right') as cover,
  exists (select 1 from models_3d m where m.listing_id = l.id and m.status = 'ready') as has_3d`;

export function searchListings(f: Filters) {
  const words = f.q.split(/\s+/).filter(Boolean).map((w) => `%${w.replace(/[\\%_]/g, "\\$&")}%`);
  return sql<ListingCard[]>`
    select ${card} from listings l
    where l.status = 'active'
      ${words.length ? sql`and (l.brand || ' ' || l.model) ilike all (${words}::text[])` : sql``}
      ${f.brand ? sql`and l.brand = ${f.brand}` : sql``}
      ${f.size ? sql`and l.size_us = ${f.size}` : sql``}
      ${f.condition ? sql`and l.condition = ${f.condition}` : sql``}
      ${f.max ? sql`and l.price_thb <= ${f.max}` : sql``}
    order by l.created_at desc limit 60`;
}

export type Featured = ListingCard & { model_url: string; is_sample: boolean };

/** The newest pair with a 3D model. A pair's own model wins over the sample shoe. */
export async function featuredListing(): Promise<Featured | null> {
  const [row] = await sql<Featured[]>`
    select ${card}, m.url as model_url, m.is_sample
    from listings l join models_3d m on m.listing_id = l.id
    where l.status = 'active' and m.status = 'ready'
    order by m.is_sample, l.created_at desc limit 1`;
  return row ?? null;
}

export async function filterOptions() {
  const rows = await sql<{ brand: string; size_us: string }[]>`
    select distinct brand, size_us from listings where status = 'active'`;
  return {
    brands: [...new Set(rows.map((r) => r.brand))].sort(),
    sizes: [...new Set(rows.map((r) => Number(r.size_us)))].sort((a, b) => a - b),
  };
}

/** How many pairs each brand has for sale. Known brands stay listed at zero, and brands sellers typed themselves come last. */
export async function brandCounts() {
  const rows = await sql<{ brand: string; pairs: number }[]>`
    select brand, count(*)::int as pairs from listings where status = 'active' group by brand order by brand`;
  const pairs = new Map(rows.map((r) => [r.brand, r.pairs]));
  const known = BRANDS.map((b) => ({ ...b, pairs: pairs.get(b.name) ?? 0 }));
  const others = rows.filter((r) => !BRANDS.some((b) => b.name === r.brand)).map((r) => ({ name: r.brand, logo: undefined, pairs: r.pairs }));
  return [...known.filter((b) => b.pairs), ...known.filter((b) => !b.pairs), ...others];
}
export type BrandCount = Awaited<ReturnType<typeof brandCounts>>[number];

export const sellerListings = (sellerId: string) => sql<ListingCard[]>`
  select ${card} from listings l where l.seller_id = ${sellerId} order by l.created_at desc`;

export type CartPair = {
  id: string;
  title: string;
  state: "available" | "own" | "gone";
  price_thb: number;
  size_us: string;
  condition: Condition | null;
  cover: string | null;
};

/** Answers for every id, in the same order, also when the pair no longer exists. */
export async function cartPairs(ids: string[], buyerId?: string): Promise<CartPair[]> {
  const known = ids.filter((id) => z.uuid().safeParse(id).success);
  const rows = await sql<(ListingCard & { seller_id: string })[]>`select ${card}, l.seller_id from listings l where l.id = any(${known}::uuid[])`;
  return ids.map((id) => {
    const row = rows.find((r) => r.id === id);
    if (!row) return { id, title: "A pair that was removed", state: "gone", price_thb: 0, size_us: "", condition: null, cover: null };
    const state = row.seller_id === buyerId ? "own" : row.status === "active" ? "available" : "gone";
    return { id, title: `${row.brand} ${row.model}`, state, price_thb: row.price_thb, size_us: row.size_us, condition: row.condition, cover: row.cutout ?? row.cover };
  });
}

export async function getListing(id: string): Promise<ListingDetail | null> {
  if (!z.uuid().safeParse(id).success) return null;
  const [row] = await sql<Omit<ListingDetail, "photos" | "defects">[]>`
    select l.id, l.brand, l.model, l.size_us, l.price_thb, l.condition, l.status, l.description, l.ai_condition,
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
