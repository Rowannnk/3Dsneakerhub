import Link from "next/link";
import { CONDITIONS, formatPrice } from "@/lib/catalog";
import type { Featured } from "@/lib/listings";
import { Icon } from "./icons";
import { Shoe3d } from "./shoe-3d";

export function Hero({ pair }: { pair: Featured | null }) {
  return (
    <section className="hero paper" data-empty={!pair || undefined}>
      <div className="hero-text">
        <h1>Used sneakers, shown as they really are</h1>
        <p className="wide-only">Turn a pair around in 3D, check its wear in the photos, and try it on your own feet with your phone&apos;s camera</p>
        <div className="actions">
          <Link href="/browse" className="button">Browse pairs</Link>
          <Link href="/sell" className="button light wide-only">Sell a pair</Link>
        </div>
      </div>
      {pair && (
        <>
          {/* Starts the model with the page, not after the 3D library. */}
          <link rel="preload" as="fetch" href={pair.model_url} crossOrigin="anonymous" />
          <div className="hero-pair">
            <Shoe3d src={pair.model_url} photo={`/files/${pair.cutout ?? pair.cover}`} alt={`3D preview of ${pair.brand} ${pair.model}`} />
          </div>
          <Link href={`/sneakers/${pair.id}`} className="hero-card">
            <span>
              <strong>{pair.brand} {pair.model}</strong>
              <span className="muted">US {Number(pair.size_us)}, {CONDITIONS[pair.condition].toLowerCase()}{pair.is_sample ? ", sample 3D shoe" : ", AI-made 3D"}</span>
            </span>
            <span className="price">{formatPrice(pair.price)}</span>
            <Icon name="next" />
          </Link>
        </>
      )}
    </section>
  );
}
