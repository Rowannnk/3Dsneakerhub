import "../../../sell/sell.css";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Icon } from "@/components/icons";
import { currentUser } from "@/lib/auth";
import { getListing } from "@/lib/listings";
import { EditForm } from "./edit-form";

export const metadata: Metadata = { title: "Edit listing" };

export default async function EditListing({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  if (!user) redirect(`/sign-in?next=/my/${id}/edit`);
  const listing = await getListing(id);
  if (!listing || listing.seller_id !== user.id) notFound();
  const locked = listing.status === "sold" || listing.status === "held";
  return (
    <>
      <Link href="/my?tab=listings" className="back"><Icon name="back" />My listings</Link>
      <h1>{listing.brand} {listing.model}</h1>
      {locked
        ? <p className="notice edit-form">{listing.status === "sold" ? "This pair is sold, so it can't be changed." : "Someone is paying for this pair right now, so it can't be changed."}</p>
        : <EditForm id={id} sizeUs={Number(listing.size_us)} priceThb={listing.price_thb} description={listing.description} defects={listing.defects.filter((d) => d.source === "seller")} />}
    </>
  );
}
