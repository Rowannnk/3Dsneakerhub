import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { CONDITION_KEYS, CONDITIONS, formatPrice } from "@/lib/catalog";
import { getListing } from "@/lib/listings";
import { getModel } from "@/lib/model-3d";
import { make3d } from "../../actions";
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
      <Viewer listingId={id} title={title} photos={listing.photos} initialModel={model} />
      <div className="info">
        <h1>{title}</h1>
        <p className="price">{formatPrice(listing.price_thb)}</p>
        <p>US {Number(listing.size_us)}, sold by {listing.seller_name}</p>

        {listing.status === "sold" ? (
          <p className="notice">This pair has been sold.</p>
        ) : isOwner ? null : user ? (
          <a className="button" href={`mailto:${listing.seller_email}?subject=${encodeURIComponent(`SneakerX: ${title}`)}`}>Contact seller</a>
        ) : (
          <Link className="button" href="/sign-in">Sign in to contact the seller</Link>
        )}
        {isOwner && model.status === "none" && (
          <form action={make3d}>
            <input type="hidden" name="id" value={id} />
            <button className="button">Make a 3D preview</button>
          </form>
        )}

        <h2>Condition</h2>
        <ol className="scale">
          {CONDITION_KEYS.map((c) => <li key={c} aria-current={c === listing.condition || undefined}>{CONDITIONS[c]}</li>)}
        </ol>
        {listing.defects.length ? (
          <ul className="wear">
            {listing.defects.map((d) => <li key={d.id}>{d.note} <span className="muted">({d.view} photo)</span></li>)}
          </ul>
        ) : (
          <p className="muted">The seller hasn&apos;t pointed out any wear. Check the photos.</p>
        )}
        {listing.description && <p className="description">{listing.description}</p>}
      </div>
    </div>
  );
}
