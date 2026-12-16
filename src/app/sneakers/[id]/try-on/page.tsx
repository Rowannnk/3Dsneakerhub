import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getListing } from "@/lib/listings";
import { getModel } from "@/lib/model-3d";
import { TryOn } from "./try-on";

export const metadata: Metadata = { title: "Try on" };

export default async function TryOnPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const listing = await getListing(id);
  if (!listing) notFound();
  const model = await getModel(id);
  if (model.status !== "ready") notFound();
  return <TryOn listingId={id} title={`${listing.brand} ${listing.model}`} modelUrl={model.url} isSample={model.isSample} />;
}
