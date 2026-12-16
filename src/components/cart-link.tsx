"use client";
import Link from "next/link";
import { useCart } from "@/lib/cart";
import { Icon } from "./icons";

export function CartLink() {
  const count = useCart()?.length ?? 0;
  return (
    <Link href="/cart" className="cart-link" aria-label={count ? `Cart, ${count} ${count === 1 ? "pair" : "pairs"}` : "Cart"}>
      <Icon name="cart" />
      {count > 0 && <span className="count">{count}</span>}
    </Link>
  );
}
