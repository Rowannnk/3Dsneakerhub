import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { CONDITION_KEYS, CONDITIONS, formatPrice } from "@/lib/catalog";
import { getListing } from "@/lib/listings";
import { getModel } from "@/lib/model-3d";
import { Make3d } from "./make-3d";
import { Viewer } from "./viewer";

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
  const title = `${listing.brand} ${listing.model}`;

  return (
    <div className="detail">
      <Viewer listingId={id} title={title} sizeUs={Number(listing.size_us)} photos={listing.photos} model={model} />
      <div className="info">
        <h1>{title}</h1>
        <p className="muted">US {Number(listing.size_us)}, sold by {listing.seller_name}</p>
        <p className="price">{formatPrice(listing.price_thb)}</p>

        <div className="actions">
        {listing.status === "sold" ? (
          <p className="notice">This pair has been sold.</p>
        ) : isOwner ? null : user ? (
          <a className="button" href={`mailto:${listing.seller_email}?subject=${encodeURIComponent(`SneakerX: ${title}`)}`}>Contact seller</a>
        ) : (
          <Link className="button" href="/sign-in">Sign in to contact the seller</Link>
        )}
          {/* A full page load, so the camera page starts clean. */}
          {model.status === "ready" && <a className="button light" href={`/sneakers/${id}/try-on`}>Try on your feet</a>}
        </div>
        {isOwner && <Make3d listingId={id} model={model} />}

        <h2>Condition</h2>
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
        {listing.description && <p className="description">{listing.description}</p>}
      </div>
    </div>
  );
}
