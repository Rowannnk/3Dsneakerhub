import Link from "next/link";
import { ListingGrid } from "@/components/listing-grid";
import { CONDITION_KEYS, CONDITIONS } from "@/lib/catalog";
import { filterOptions, parseFilters, searchListings } from "@/lib/listings";

export default async function Marketplace({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const filters = parseFilters(params);
  const [listings, options] = await Promise.all([searchListings(filters), filterOptions()]);
  const filtered = Boolean(filters.q || filters.brand || filters.size || filters.condition || filters.max);

  return (
    <>
      <h1>Used sneakers, shown as they really are</h1>
      <form className="filters" key={JSON.stringify(filters)}>
        <label className="grow">Search<input type="search" name="q" defaultValue={filters.q} placeholder="Brand or model" /></label>
        <label>Brand
          <select name="brand" defaultValue={filters.brand}>
            <option value="">Any</option>
            {options.brands.map((b) => <option key={b}>{b}</option>)}
          </select>
        </label>
        <label>US size
          <select name="size" defaultValue={filters.size ?? ""}>
            <option value="">Any</option>
            {options.sizes.map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>
        <label>Condition
          <select name="condition" defaultValue={filters.condition ?? ""}>
            <option value="">Any</option>
            {CONDITION_KEYS.map((c) => <option key={c} value={c}>{CONDITIONS[c]}</option>)}
          </select>
        </label>
        <label>Max price (฿)<input type="number" name="max" min={1} defaultValue={filters.max} /></label>
        <button className="button dark">Search</button>
      </form>
      {listings.length ? (
        <ListingGrid listings={listings} />
      ) : (
        <div className="empty">
          <h2>{filtered ? "No pairs match your search" : "No pairs for sale yet"}</h2>
          {filtered ? <Link href="/" className="button dark">Clear filters</Link> : <Link href="/sell" className="button">Sell the first pair</Link>}
        </div>
      )}
    </>
  );
}
