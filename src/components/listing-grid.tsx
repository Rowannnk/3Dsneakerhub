import Image from "next/image";
import Link from "next/link";
import { ViewTransition } from "react";
import { CONDITIONS, formatPrice } from "@/lib/catalog";
import type { ListingCard } from "@/lib/listings";
import { savedIds } from "@/lib/saved";
import { CardPending } from "./card-pending";
import { Heart } from "./heart";

const TAGS: Partial<Record<ListingCard["status"], string>> = { sold: "Sold", held: "On hold", off: "Off sale" };

// Cards in view when a page opens: one row on a computer, two on a phone.
const FIRST_IN_VIEW = 4;

type Props = {
  listings: ListingCard[];
  footer?: (l: ListingCard) => React.ReactNode;
  /** For a grid near the top of its page. Its first photos load right away. */
  atTop?: boolean;
};

export async function ListingGrid({ listings, footer, atTop }: Props) {
  const saved = await savedIds();
  return (
    <ul className="grid">
      {listings.map((l, i) => (
        <li key={l.id} className="card">
          <Link href={`/sneakers/${l.id}`}>
            <span className="card-photo" data-cut={l.cutout ? "" : undefined}>
              <ViewTransition name={`shoe-${l.id}`} share="shoe" default="none">
                <Image src={`/files/${l.cutout ?? l.cover}`} alt="" width={640} height={480} sizes="(max-width: 760px) 50vw, 300px" loading={atTop && i < FIRST_IN_VIEW ? "eager" : "lazy"} />
              </ViewTransition>
              {TAGS[l.status] ? <span className="tag">{TAGS[l.status]}</span> : l.has_3d && <span className="tag">3D</span>}
            </span>
            <span className="card-title">{l.brand} {l.model}</span>
            <span className="muted">US {Number(l.size_us)}, {CONDITIONS[l.condition].toLowerCase()}</span>
            <span className="card-price">{formatPrice(l.price)}</span>
            <CardPending />
          </Link>
          {footer ? footer(l) : <Heart id={l.id} title={`${l.brand} ${l.model}`} saved={saved.has(l.id)} />}
        </li>
      ))}
    </ul>
  );
}
