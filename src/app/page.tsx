import Link from "next/link";
import { Hero } from "@/components/hero";
import { ListingGrid } from "@/components/listing-grid";
import { CONDITION_KEYS, CONDITIONS, type Condition } from "@/lib/catalog";
import { featuredListing, filterOptions, parseFilters, searchListings, type Filters } from "@/lib/listings";

function withCondition(filters: Filters, condition?: Condition) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...filters, condition })) if (value) query.set(key, String(value));
  return `/?${query}#pairs`;
}

export default async function Marketplace({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const filters = parseFilters(params);
  const filtered = Boolean(filters.q || filters.brand || filters.size || filters.condition || filters.max);
  const [listings, options, featured] = await Promise.all([searchListings(filters), filterOptions(), filtered ? null : featuredListing()]);

  return (
    <>
      {!filtered && <Hero pair={featured} />}
      <section id="pairs" className="pairs">
        <h2>{filtered ? `${listings.length} ${listings.length === 1 ? "pair" : "pairs"} found` : "Pairs for sale"}</h2>
        <form className="filters" action="/#pairs" key={JSON.stringify(filters)}>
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
          <label>Max price (฿)<input type="number" name="max" min={1} defaultValue={filters.max} /></label>
          {filters.condition && <input type="hidden" name="condition" value={filters.condition} />}
          <button className="button">Search</button>
        </form>
        <nav className="pills" aria-label="Condition">
          <Link href={withCondition(filters)} scroll={false} aria-current={!filters.condition || undefined}>All</Link>
          {CONDITION_KEYS.map((c) => (
            <Link key={c} href={withCondition(filters, c)} scroll={false} aria-current={c === filters.condition || undefined}>{CONDITIONS[c]}</Link>
          ))}
        </nav>
        {listings.length ? (
          <ListingGrid listings={listings} />
        ) : (
          <div className="empty">
            <h3>{filtered ? "No pairs match your search" : "No pairs for sale yet"}</h3>
            {filtered ? <Link href="/" className="button">Clear filters</Link> : <Link href="/sell" className="button">Sell the first pair</Link>}
          </div>
        )}
      </section>
    </>
  );
}
