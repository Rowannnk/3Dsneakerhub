import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { LinkPending } from "@/components/link-pending";
import { ListingGrid } from "@/components/listing-grid";
import { CONDITION_KEYS, CONDITIONS } from "@/lib/catalog";
import { filterOptions, PAGE_SIZE, parseFilters, searchListings, type Filters } from "@/lib/listings";

export const metadata: Metadata = { title: "Browse" };

function browseLink(filters: Omit<Filters, "page"> & { page?: number }) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) if (value) query.set(key, String(value));
  return `/browse?${query}`;
}

export default async function Browse({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { page, ...filters } = parseFilters(await searchParams);
  const filtered = Boolean(filters.q || filters.brand || filters.size || filters.condition || filters.max);
  const [listings, options] = await Promise.all([searchListings({ ...filters, page }), filterOptions()]);
  const total = listings[0]?.total ?? 0;
  // A brand with nothing for sale can still be chosen on the brands page.
  const brands = filters.brand && !options.brands.includes(filters.brand) ? [filters.brand, ...options.brands] : options.brands;

  return (
    <>
      <h1>{filters.brand || "Browse"}</h1>
      <form className="filters" action="/browse" key={JSON.stringify(filters)}>
        <div className="search">
          <Icon name="search" />
          <input type="search" name="q" aria-label="Search" defaultValue={filters.q} placeholder="Brand or model" />
          <button className="button">Search</button>
        </div>
        <label>Brand
          <select name="brand" defaultValue={filters.brand}>
            <option value="">Any</option>
            {brands.map((b) => <option key={b}>{b}</option>)}
          </select>
        </label>
        <label>US size
          <select name="size" defaultValue={filters.size ?? ""}>
            <option value="">Any</option>
            {options.sizes.map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>
        <label>Max price (€)<input type="number" name="max" min={1} defaultValue={filters.max} placeholder="Any" /></label>
        {filters.condition && <input type="hidden" name="condition" value={filters.condition} />}
      </form>
      <nav className="pills" aria-label="Condition">
        <Link href={browseLink({ ...filters, condition: undefined })} aria-current={!filters.condition || undefined}>All<LinkPending /></Link>
        {CONDITION_KEYS.map((c) => (
          <Link key={c} href={browseLink({ ...filters, condition: c })} aria-current={c === filters.condition || undefined}>{CONDITIONS[c]}<LinkPending /></Link>
        ))}
      </nav>
      {listings.length ? (
        <>
          <div className="section-head results">
            <p className="muted">{total} {total === 1 ? "pair" : "pairs"}</p>
            {filtered && <Link href="/browse">Clear filters</Link>}
          </div>
          <ListingGrid listings={listings} atTop />
          {total > PAGE_SIZE && (
            <nav className="pager" aria-label="Pages">
              {page > 1 && <Link href={browseLink({ ...filters, page: page - 1 })} className="button light">Previous<LinkPending /></Link>}
              <span className="muted">Page {page} of {Math.ceil(total / PAGE_SIZE)}</span>
              {page * PAGE_SIZE < total && <Link href={browseLink({ ...filters, page: page + 1 })} className="button light">Next<LinkPending /></Link>}
            </nav>
          )}
        </>
      ) : (
        <div className="empty">
          <h2>{page > 1 ? "There are no more pairs" : filtered ? "No pairs match your search" : "No pairs for sale yet"}</h2>
          <div className="actions">
            {(filtered || page > 1) && <Link href="/browse" className="button">See all pairs</Link>}
            <Link href="/sell" className="button light">Sell a pair</Link>
          </div>
        </div>
      )}
    </>
  );
}
