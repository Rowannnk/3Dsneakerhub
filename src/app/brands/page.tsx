import type { Metadata } from "next";
import { BrandTiles } from "@/components/brand-tiles";
import { brandCounts } from "@/lib/listings";

export const metadata: Metadata = { title: "Brands" };

export default async function Brands() {
  return (
    <>
      <h1>Brands</h1>
      <BrandTiles brands={await brandCounts()} />
    </>
  );
}
