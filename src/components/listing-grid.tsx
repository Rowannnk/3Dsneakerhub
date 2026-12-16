import Image from "next/image";
import Link from "next/link";
import { CONDITIONS, formatPrice } from "@/lib/catalog";
import type { ListingCard } from "@/lib/listings";

export function ListingGrid({ listings, footer }: { listings: ListingCard[]; footer?: (l: ListingCard) => React.ReactNode }) {
  return (
    <ul className="grid">
      {listings.map((l) => (
        <li key={l.id}>
          <Link href={`/sneakers/${l.id}`} className="card">
            <span className="card-photo">
              <Image src={`/files/${l.cover}`} alt="" width={640} height={480} />
              {l.status === "sold" ? <span className="tag">Sold</span> : l.has_3d && <span className="tag">3D</span>}
            </span>
            <span className="card-title">{l.brand} {l.model}</span>
            <span className="muted">US {Number(l.size_us)}, {CONDITIONS[l.condition].toLowerCase()}</span>
            <strong>{formatPrice(l.price_thb)}</strong>
          </Link>
          {footer?.(l)}
        </li>
      ))}
    </ul>
  );
}
