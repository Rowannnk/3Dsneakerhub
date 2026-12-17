import Link from "next/link";
import { CONDITIONS, formatPrice, SHIPPING } from "@/lib/catalog";
import type { CartPair } from "@/lib/listings";
import { sizedPhoto } from "@/lib/photo-sizes";

const STATES: Record<Exclude<CartPair["state"], "available">, string> = {
  own: "This is your own pair",
  gone: "No longer for sale",
};

export function CartLines({ pairs, onRemove }: { pairs: CartPair[]; onRemove?: (id: string) => void }) {
  return (
    <ul className="lines">
      {pairs.map((p) => (
        <li key={p.id}>
          {/* eslint-disable-next-line @next/next/no-img-element -- small, and already sized by the app */}
          {p.cover ? <img src={`/files/${sizedPhoto(p.cover, 320)}`} alt="" /> : <span className="line-blank" />}
          <div>
            {p.state === "gone" ? <strong>{p.title}</strong> : <Link href={`/sneakers/${p.id}`}><strong>{p.title}</strong></Link>}
            {p.condition && <span className="muted">US {Number(p.size_us)}, {CONDITIONS[p.condition].toLowerCase()}</span>}
            {p.state !== "available" && <span className="error">{STATES[p.state]}</span>}
          </div>
          <div className="line-end">
            {p.state === "available" && <strong>{formatPrice(p.price)}</strong>}
            {onRemove && <button className="link" onClick={() => onRemove(p.id)} aria-label={`Remove ${p.title}`}>Remove</button>}
          </div>
        </li>
      ))}
    </ul>
  );
}

export function OrderTotal({ pairs }: { pairs: { price: number }[] }) {
  const subtotal = pairs.reduce((sum, p) => sum + p.price, 0);
  const shipping = pairs.length * SHIPPING;
  return (
    <dl className="total">
      <dt>{pairs.length} {pairs.length === 1 ? "pair" : "pairs"}</dt><dd>{formatPrice(subtotal)}</dd>
      <dt>Shipping, {formatPrice(SHIPPING)} a pair</dt><dd>{formatPrice(shipping)}</dd>
      <dt>Total</dt><dd>{formatPrice(subtotal + shipping)}</dd>
    </dl>
  );
}
