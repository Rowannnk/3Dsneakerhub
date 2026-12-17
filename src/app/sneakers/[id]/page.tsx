import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Heart } from "@/components/heart";
import { Icon } from "@/components/icons";
import { currentUser } from "@/lib/auth";
import { CONDITION_KEYS, CONDITIONS, formatPrice } from "@/lib/catalog";
import { getListing } from "@/lib/listings";
import { savedIds } from "@/lib/saved";
import { getModel } from "@/lib/model-3d";
import { CartButton } from "./cart-button";
import { Make3d } from "./make-3d";
import { PairTabs } from "./pair-tabs";
import { Viewer } from "./viewer";

const NOT_FOR_SALE = {
  sold: "This pair has been sold.",
  held: "Someone is paying for this pair. If they don't finish, it's back on sale within 30 minutes.",
  off: "The seller has taken this pair off sale.",
};

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const listing = await getListing((await params).id);
  return { title: listing ? `${listing.brand} ${listing.model}` : "Not found" };
}

export default async function SneakerPage({ params }: Props) {
  const { id } = await params;
  const [listing, user] = await Promise.all([getListing(id), currentUser()]);
  if (!listing) notFound();
  const model = await getModel(id);
  const isOwner = user?.id === listing.seller_id;
  const canBuy = listing.status === "active" && !isOwner;
  const title = `${listing.brand} ${listing.model}`;

  const condition = (
    <>
      <ol className="scale">
        {CONDITION_KEYS.map((c) => <li key={c} aria-current={c === listing.condition || undefined}>{CONDITIONS[c]}</li>)}
      </ol>
      {listing.ai_condition && listing.ai_condition !== listing.condition && (
        <p>The seller chose this grade. The AI check suggested <strong>{CONDITIONS[listing.ai_condition]}</strong>.</p>
      )}
      {listing.defects.length > 0 && (
        <ul className="wear">
          {listing.defects.map((d) => (
            <li key={d.id}>
              {d.note} <span className="muted">({d.view} photo{d.source === "ai" && ", found by AI"}{d.source === "ai_disputed" && ", found by AI, seller disagrees"})</span>
            </li>
          ))}
        </ul>
      )}
      <p className="muted">
        {listing.ai_condition
          ? "AI checked these photos. It can miss things, so look at them yourself."
          : listing.defects.length
            ? "The seller described the wear. AI hasn't checked these photos."
            : "The seller hasn't pointed out any wear, and AI hasn't checked these photos. Look at them closely."}
      </p>
    </>
  );
  const details = (
    <>
      <dl className="facts">
        <dt>Brand</dt><dd><Link href={`/browse?brand=${encodeURIComponent(listing.brand)}`}>{listing.brand}</Link></dd>
        <dt>Model</dt><dd>{listing.model}</dd>
        <dt>US size</dt><dd>{Number(listing.size_us)}</dd>
        <dt>Seller</dt><dd>{listing.seller_name}</dd>
      </dl>
      {listing.description && <p className="description">{listing.description}</p>}
    </>
  );

  return (
    <>
      <Link href="/browse" className="back"><Icon name="back" />All pairs</Link>
      <div className="detail">
        <div className="pair-head">
          <div className="pair-title">
            <h1>{title}</h1>
            {!isOwner && <Heart id={id} title={title} saved={(await savedIds()).has(id)} />}
          </div>
          <p className="muted">US {Number(listing.size_us)}, sold by {listing.seller_name}</p>
        </div>
        <Viewer listingId={id} title={title} sizeUs={Number(listing.size_us)} photos={listing.photos} model={model} />
        <div className="info">
          <div className="actions">
            <div className={canBuy ? "offer buy" : "offer"}>
              <p className="price">{formatPrice(listing.price)}</p>
              {canBuy && <CartButton id={id} />}
            </div>
            {listing.status !== "active" && <p className="notice">{NOT_FOR_SALE[listing.status]}</p>}
            {/* A full page load, so the camera page starts clean. */}
            {model.status === "ready" && <a className="button light" href={`/sneakers/${id}/try-on`}><Icon name="scan" />Try on your feet</a>}
          </div>
          {!isOwner && (
            <a className="contact" href={user ? `mailto:${listing.seller_email}?subject=${encodeURIComponent(`SneakerX: ${title}`)}` : `/sign-in?next=/sneakers/${id}`}>
              <Icon name="mail" />{user ? "Ask the seller a question" : "Sign in to ask the seller a question"}
            </a>
          )}
          {isOwner && <Make3d listingId={id} model={model} />}
          <PairTabs tabs={[{ label: "Condition", content: condition }, { label: "Details", content: details }]} />
        </div>
      </div>
    </>
  );
}
