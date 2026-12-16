import "./my.css";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ListingGrid } from "@/components/listing-grid";
import { currentUser } from "@/lib/auth";
import { sellerListings } from "@/lib/listings";
import { setStatus, signOut } from "../actions";
import { StatePage } from "../state-page";
import { DeleteListing } from "./delete-listing";

export const metadata: Metadata = { title: "Account" };

export default async function MyListings() {
  const user = await currentUser();
  if (!user) redirect("/sign-in");
  const listings = await sellerListings(user.id);
  const account = (
    <section className="account">
      <span className="avatar" aria-hidden="true">
        {user.name.slice(0, 1).toUpperCase()}
      </span>
      <div>
        <h1>{user.name}</h1>
        <p className="muted">{user.email}</p>
      </div>
      <form action={signOut}>
        <button className="button light">Sign out</button>
      </form>
    </section>
  );
  if (!listings.length) {
    return (
      <>
        {account}
        <StatePage title="You haven't listed anything yet" as="h2">
          <p>
            Add four photos of one shoe and the 3D preview is made from them.
          </p>
          <Link href="/sell" className="button">
            Sell Your Sneaker
          </Link>
        </StatePage>
      </>
    );
  }
  return (
    <>
      {account}
      <div className="section-head">
        <h2>My listings</h2>
        <span className="muted">
          {listings.length} {listings.length === 1 ? "pair" : "pairs"}
        </span>
      </div>
      <ListingGrid
        listings={listings}
        footer={(l) => (
          <div className="my-actions">
            <form action={setStatus}>
              <input type="hidden" name="id" value={l.id} />
              <input
                type="hidden"
                name="status"
                value={l.status === "sold" ? "active" : "sold"}
              />
              <button className="link">
                {l.status === "sold" ? "Put back on sale" : "Mark as sold"}
              </button>
            </form>
            <DeleteListing id={l.id} title={`${l.brand} ${l.model}`} />
          </div>
        )}
      />
    </>
  );
}
