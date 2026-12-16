import "./my.css";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ListingGrid } from "@/components/listing-grid";
import { currentUser } from "@/lib/auth";
import { sellerListings } from "@/lib/listings";
import { setStatus } from "../actions";
import { StatePage } from "../state-page";
import { DeleteListing } from "./delete-listing";

export const metadata: Metadata = { title: "My listings" };

export default async function MyListings() {
  const user = await currentUser();
  if (!user) redirect("/sign-in");
  const listings = await sellerListings(user.id);
  if (!listings.length) {
    return (
      <StatePage title="You haven't listed anything yet" as="h2">
        <p>Add four photos of one shoe and the 3D preview is made from them.</p>
        <Link href="/sell" className="button">Sell a pair</Link>
      </StatePage>
    );
  }
  return (
    <>
      <div className="my-head">
        <div>
          <h1>My listings</h1>
          <p className="muted">{listings.length} {listings.length === 1 ? "pair" : "pairs"}</p>
        </div>
        <Link href="/sell" className="button">Sell a pair</Link>
      </div>
      <ListingGrid
        listings={listings}
        footer={(l) => (
          <div className="my-actions">
            <form action={setStatus}>
              <input type="hidden" name="id" value={l.id} />
              <input type="hidden" name="status" value={l.status === "sold" ? "active" : "sold"} />
              <button className="link">{l.status === "sold" ? "Put back on sale" : "Mark as sold"}</button>
            </form>
            <DeleteListing id={l.id} title={`${l.brand} ${l.model}`} />
          </div>
        )}
      />
    </>
  );
}
