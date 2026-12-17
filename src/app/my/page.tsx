import "./my.css";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LinkPending } from "@/components/link-pending";
import { ListingGrid } from "@/components/listing-grid";
import { currentUser } from "@/lib/auth";
import { savedListings, sellerListings, type ListingCard } from "@/lib/listings";
import { buyerOrders, sellerOrders } from "@/lib/orders";
import { setStatus, signOut } from "../actions";
import { OrderLines } from "../orders/order-lines";
import { DeleteListing } from "./delete-listing";

export const metadata: Metadata = { title: "Account" };

const TABS = { buying: "Buying", sales: "Sales", listings: "Listings", saved: "Saved" };
type Tab = keyof typeof TABS;

function Empty({ title, children, href, label }: { title: string; children: React.ReactNode; href: string; label: string }) {
  return (
    <div className="empty">
      <h2>{title}</h2>
      <p className="muted">{children}</p>
      <Link href={href} className="button">{label}</Link>
    </div>
  );
}

function Listings({ listings }: { listings: ListingCard[] }) {
  return (
    <ListingGrid
      listings={listings}
      footer={(l) => l.status !== "held" && l.status !== "sold" && (
        <div className="my-actions">
          <Link href={`/my/${l.id}/edit`} className="link">Edit</Link>
          <form action={setStatus}>
            <input type="hidden" name="id" value={l.id} />
            <input type="hidden" name="status" value={l.status === "off" ? "active" : "off"} />
            <button className="link">{l.status === "off" ? "Put back on sale" : "Take off sale"}</button>
          </form>
          {!l.has_orders && <DeleteListing id={l.id} title={`${l.brand} ${l.model}`} />}
        </div>
      )}
    />
  );
}

export default async function Account({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/sign-in");
  const [bought, sold, listings, saved] = await Promise.all([buyerOrders(user.id), sellerOrders(user.id), sellerListings(user.id), savedListings(user.id)]);
  const asked = (await searchParams).tab;
  const tab: Tab = asked && asked in TABS ? (asked as Tab) : listings.length ? "listings" : "buying";
  const toShip = sold.filter((o) => o.status === "paid").length;

  return (
    <>
      <section className="account">
        <span className="avatar" aria-hidden="true">{user.name.slice(0, 1).toUpperCase()}</span>
        <div>
          <h1>{user.name}</h1>
          <p className="muted">{user.email}</p>
        </div>
        <form action={signOut}><button className="button light">Sign out</button></form>
      </section>
      <nav className="pills" aria-label="Account">
        {(Object.keys(TABS) as Tab[]).map((t) => (
          <Link key={t} href={`/my?tab=${t}`} aria-current={t === tab ? "page" : undefined}>
            {TABS[t]}{t === "sales" && toShip > 0 && <span className="count">{toShip} to ship</span>}
            <LinkPending />
          </Link>
        ))}
      </nav>
      {tab === "buying" && (bought.length
        ? <OrderLines orders={bought} as="buyer" />
        : <Empty title="You haven't bought anything yet" href="/browse" label="Browse pairs">Pairs you buy show up here, with their tracking numbers.</Empty>)}
      {tab === "sales" && (sold.length
        ? <OrderLines orders={sold} as="seller" />
        : <Empty title="No sales yet" href="/sell" label="Sell a pair">When someone buys a pair of yours, the delivery address shows up here.</Empty>)}
      {tab === "listings" && (listings.length
        ? <Listings listings={listings} />
        : <Empty title="You haven't listed anything yet" href="/sell" label="Sell Your Sneaker">Add four photos of one shoe and the 3D preview is made from them.</Empty>)}
      {tab === "saved" && (saved.length
        ? <ListingGrid listings={saved} />
        : <Empty title="No saved pairs" href="/browse" label="Browse pairs">Tap the heart on a pair to find it here later. Saving doesn&apos;t hold it, so someone else can still buy it.</Empty>)}
    </>
  );
}
