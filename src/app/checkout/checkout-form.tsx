"use client";
import Link from "next/link";
import { useActionState, useEffect } from "react";
import { useCart } from "@/lib/cart";
import { SHIPPING_THB } from "@/lib/catalog";
import { CartLines, OrderTotal } from "../cart/cart-lines";
import { useCartPairs } from "../cart/use-cart-pairs";
import { pay } from "./actions";

export function CheckoutForm() {
  const ids = useCart();
  const { pairs, failed, retry } = useCartPairs(ids);
  const [state, action, pending] = useActionState(pay, null);

  // After a refusal, show what changed.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- only when a new answer arrives
  useEffect(() => { if (state) retry(); }, [state]);

  if (ids?.length === 0) return <div className="empty"><h2>Your cart is empty</h2><Link href="/browse" className="button">Browse pairs</Link></div>;
  if (failed) return <div className="empty"><p role="alert">Your cart couldn&apos;t be loaded.</p><button className="button" onClick={retry}>Try again</button></div>;
  if (!pairs) return <p className="muted" role="status">Loading your cart…</p>;

  const total = pairs.reduce((sum, p) => sum + p.price_thb + SHIPPING_THB, 0);
  const blocked = pairs.some((p) => p.state !== "available");
  return (
    <form action={action} className="cart">
      {pairs.map((p) => <input key={p.id} type="hidden" name="id" value={p.id} />)}
      <input type="hidden" name="total" value={total} />
      <section className="summary">
        <h2>Delivery</h2>
        <label>Full name<input name="name" autoComplete="name" required maxLength={80} defaultValue={state?.delivery.name} /></label>
        <label>Phone<input name="phone" type="tel" autoComplete="tel" required maxLength={20} defaultValue={state?.delivery.phone} /></label>
        <label>Address<textarea name="address" autoComplete="street-address" rows={4} required maxLength={400} defaultValue={state?.delivery.address} /></label>
        <p className="muted">Only the sellers of these pairs see this, after you pay.</p>
      </section>
      <aside className="summary">
        <CartLines pairs={pairs} />
        <OrderTotal pairs={pairs.filter((p) => p.state === "available")} />
        {state && <p className="error" role="alert">{state.error}</p>}
        {blocked
          ? <Link href="/cart" className="button">Go back to your cart</Link>
          : <button className="button" disabled={pending}>{pending ? "Opening the payment page…" : "Pay by card"}</button>}
        <p className="muted">This is a demo, so no real money moves. Use the test card 4242 4242 4242 4242 with any future date and any CVC. The pairs are held for you for 30 minutes.</p>
      </aside>
    </form>
  );
}
