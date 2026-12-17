import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { getListing } from "@/lib/listings";
import { getModel } from "@/lib/model-3d";
import { TryOn } from "./try-on";

export const metadata: Metadata = { title: "Try on" };
// Lets the camera bar sit inside the phone's safe areas.
export const viewport: Viewport = { viewportFit: "cover" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ debug?: string }> };

export default async function TryOnPage({ params, searchParams }: Props) {
  const { id } = await params;
  const [listing, user] = await Promise.all([getListing(id), currentUser()]);
  if (!listing) notFound();
  const model = await getModel(id);
  if (model.status !== "ready") notFound();
  const canBuy = listing.status === "active" && user?.id !== listing.seller_id;
  return <TryOn listingId={id} title={`${listing.brand} ${listing.model}`} sizeUs={Number(listing.size_us)} price={listing.price} canBuy={canBuy} photo={`/files/${listing.photos[0].file}`} modelUrl={model.url} isSample={model.isSample} debug={(await searchParams).debug !== undefined} />;
}
