import Link from "next/link";
import { BrandTiles } from "@/components/brand-tiles";
import { Hero } from "@/components/hero";
import { ListingGrid } from "@/components/listing-grid";
import { brandCounts, featuredListing, parseFilters, searchListings } from "@/lib/listings";

const NEWEST = 8;

// The session cookie is read in the layout, so this always shows the latest pairs.
export default async function Home() {
  const [listings, brands, featured] = await Promise.all([searchListings(parseFilters({})), brandCounts(), featuredListing()]);
  return (
    <>
      <Hero pair={featured} />
      <section className="home-section">
        <div className="section-head"><h2>Brands</h2><Link href="/brands">See all</Link></div>
        <BrandTiles brands={brands} row />
      </section>
      <section className="home-section">
        <div className="section-head"><h2>Newest pairs</h2>{listings.length > 0 && <Link href="/browse">See all</Link>}</div>
        {listings.length ? (
          <ListingGrid listings={listings.slice(0, NEWEST)} />
        ) : (
          <div className="empty"><h3>No pairs for sale yet</h3><Link href="/sell" className="button">Sell the first pair</Link></div>
        )}
      </section>
    </>
  );
}
