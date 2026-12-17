"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useCart } from "@/lib/cart";
import { SHIPPING } from "@/lib/catalog";
import { readDelivery, saveDelivery } from "@/lib/delivery-draft";
import { DROPPED, useFormAction } from "@/lib/use-form-action";
import { CartLines, OrderTotal } from "../cart/cart-lines";
import { useCartPairs } from "../cart/use-cart-pairs";
import { pay } from "./actions";

export function CheckoutForm({ userId }: { userId: string }) {
  const ids = useCart();
  const { pairs, failed, retry } = useCartPairs(ids);
  const { state: error, pending, form } = useFormAction(pay, DROPPED);

  // After a refusal, show what changed.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- only when an answer arrives
  useEffect(() => { if (error && !pending) retry(); }, [error, pending]);

  if (ids?.length === 0) return <div className="empty"><h2>Your cart is empty</h2><Link href="/browse" className="button">Browse pairs</Link></div>;
  if (failed && !pairs) return <div className="empty"><p role="alert">Your cart couldn&apos;t be loaded.</p><button className="button" onClick={retry}>Try again</button></div>;
  if (!pairs) return <p className="muted" role="status">Loading your cart…</p>;

  const total = pairs.reduce((sum, p) => sum + p.price + SHIPPING, 0);
  const blocked = pairs.some((p) => p.state !== "available");
  return (
    <form {...form} onChange={(e) => saveDelivery(userId, e.currentTarget)} className="cart">
      {pairs.map((p) => <input key={p.id} type="hidden" name="id" value={p.id} />)}
      <input type="hidden" name="total" value={total} />
      <section className="summary">
        <h2>Delivery</h2>
        <DeliveryFields userId={userId} />
        <p className="muted">Only the sellers of these pairs see this, after you pay.</p>
      </section>
      <aside className="summary">
        <CartLines pairs={pairs} />
        <OrderTotal pairs={pairs.filter((p) => p.state === "available")} />
        {error && <p className="error" role="alert">{error}</p>}
        {blocked
          ? <Link href="/cart" className="button">Go back to your cart</Link>
          : <button className="button" disabled={pending}>{pending ? "Opening the payment page…" : "Pay by card"}</button>}
        <p className="muted">This is a demo, so no real money moves. Use the test card 4242 4242 4242 4242 with any future date and any CVC. The pairs are held for you for 30 minutes.</p>
      </aside>
    </form>
  );
}

/** Only shown once the cart has loaded, so never on the server, which has no draft to read. */
function DeliveryFields({ userId }: { userId: string }) {
  const [draft] = useState(() => readDelivery(userId));
  return (
    <>
      <label>Full name<input name="name" autoComplete="name" required maxLength={80} defaultValue={draft.name} /></label>
      <label>Phone<input name="phone" type="tel" autoComplete="tel" required maxLength={20} defaultValue={draft.phone} /></label>
      <label>Address<textarea name="address" autoComplete="street-address" rows={4} required maxLength={400} defaultValue={draft.address} /></label>
    </>
  );
}
