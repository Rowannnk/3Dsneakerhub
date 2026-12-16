"use client";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { removeFromCart, useCart } from "@/lib/cart";
import { CartLines, OrderTotal } from "./cart-lines";
import { useCartPairs } from "./use-cart-pairs";

export function Cart() {
  const ids = useCart();
  const { pairs, failed, retry } = useCartPairs(ids);

  if (ids?.length === 0) {
    return (
      <div className="empty">
        <h2>Your cart is empty</h2>
        <p className="muted">There&apos;s only one of each pair, so adding one here doesn&apos;t save it for you.</p>
        <Link href="/browse" className="button">Browse pairs</Link>
      </div>
    );
  }
  if (failed) return <div className="empty"><p role="alert">Your cart couldn&apos;t be loaded.</p><button className="button" onClick={retry}>Try again</button></div>;
  if (!pairs) return <p className="muted" role="status">Loading your cart…</p>;

  const ready = pairs.filter((p) => p.state === "available");
  return (
    <div className="cart">
      <CartLines pairs={pairs} onRemove={(id) => removeFromCart([id])} />
      <aside className="summary">
        <OrderTotal pairs={ready} />
        {ready.length < pairs.length && <p className="notice">Remove the pairs you can&apos;t buy to continue.</p>}
        {ready.length === pairs.length && <Link href="/checkout" className="button">Check out<Icon name="next" /></Link>}
      </aside>
    </div>
  );
}
