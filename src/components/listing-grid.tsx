import Image from "next/image";
import Link from "next/link";
import { ViewTransition } from "react";
import { CONDITIONS, formatPrice } from "@/lib/catalog";
import type { ListingCard } from "@/lib/listings";

export function ListingGrid({ listings, footer }: { listings: ListingCard[]; footer?: (l: ListingCard) => React.ReactNode }) {
  return (
    <ul className="grid">
      {listings.map((l) => (
        <li key={l.id} className="card">
          <Link href={`/sneakers/${l.id}`}>
            <span className="card-photo" data-cut={l.cutout ? "" : undefined}>
              <ViewTransition name={`shoe-${l.id}`} share="shoe" default="none">
                <Image src={`/files/${l.cutout ?? l.cover}`} alt="" width={640} height={480} />
              </ViewTransition>
              {l.status === "sold" ? <span className="tag">Sold</span> : l.has_3d && <span className="tag">3D</span>}
            </span>
            <span className="card-title">{l.brand} {l.model}</span>
            <span className="muted">US {Number(l.size_us)}, {CONDITIONS[l.condition].toLowerCase()}</span>
            <span className="card-price">{formatPrice(l.price_thb)}</span>
          </Link>
          {footer?.(l)}
        </li>
      ))}
    </ul>
  );
}
