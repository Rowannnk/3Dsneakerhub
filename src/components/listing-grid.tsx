import Image from "next/image";
import Link from "next/link";
import { ViewTransition } from "react";
import { CONDITIONS, formatPrice } from "@/lib/catalog";
import type { ListingCard } from "@/lib/listings";
import { savedIds } from "@/lib/saved";
import { Heart } from "./heart";

const TAGS: Partial<Record<ListingCard["status"], string>> = { sold: "Sold", held: "On hold", off: "Off sale" };

export async function ListingGrid({ listings, footer }: { listings: ListingCard[]; footer?: (l: ListingCard) => React.ReactNode }) {
  const saved = await savedIds();
  return (
    <ul className="grid">
      {listings.map((l) => (
        <li key={l.id} className="card">
          <Link href={`/sneakers/${l.id}`}>
            <span className="card-photo" data-cut={l.cutout ? "" : undefined}>
              <ViewTransition name={`shoe-${l.id}`} share="shoe" default="none">
                <Image src={`/files/${l.cutout ?? l.cover}`} alt="" width={640} height={480} />
              </ViewTransition>
              {TAGS[l.status] ? <span className="tag">{TAGS[l.status]}</span> : l.has_3d && <span className="tag">3D</span>}
            </span>
            <span className="card-title">{l.brand} {l.model}</span>
            <span className="muted">US {Number(l.size_us)}, {CONDITIONS[l.condition].toLowerCase()}</span>
            <span className="card-price">{formatPrice(l.price_thb)}</span>
          </Link>
          {footer ? footer(l) : <Heart id={l.id} title={`${l.brand} ${l.model}`} saved={saved.has(l.id)} />}
        </li>
      ))}
    </ul>
  );
}
