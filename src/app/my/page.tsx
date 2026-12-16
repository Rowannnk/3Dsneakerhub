import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ListingGrid } from "@/components/listing-grid";
import { currentUser } from "@/lib/auth";
import { sellerListings } from "@/lib/listings";
import { setStatus } from "../actions";
import { DeleteListing } from "./delete-listing";

export const metadata: Metadata = { title: "My listings" };

export default async function MyListings() {
  const user = await currentUser();
  if (!user) redirect("/sign-in");
  const listings = await sellerListings(user.id);
  return (
    <>
      <h1>My listings</h1>
      {listings.length ? (
        <ListingGrid
          listings={listings}
          footer={(l) => (
            <div className="card-actions">
            <form action={setStatus}>
              <input type="hidden" name="id" value={l.id} />
              <input type="hidden" name="status" value={l.status === "sold" ? "active" : "sold"} />
              <button className="link">{l.status === "sold" ? "Put back on sale" : "Mark as sold"}</button>
            </form>
            <DeleteListing id={l.id} title={`${l.brand} ${l.model}`} />
            </div>
          )}
        />
      ) : (
        <div className="empty">
          <h2>You haven&apos;t listed anything yet</h2>
          <Link href="/sell" className="button">Sell a pair</Link>
        </div>
      )}
    </>
  );
}
