"use client";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { addToCart, useCart } from "@/lib/cart";

/** `fullLoad` opens the cart with a full page load, which turns the try-on camera off. */
export function CartButton({ id, fullLoad }: { id: string; fullLoad?: boolean }) {
  const inCart = useCart()?.includes(id);
  const CartLink = fullLoad ? "a" : Link;
  if (inCart) return <CartLink href="/cart" className="button"><Icon name="cart" />View cart</CartLink>;
  return <button className="button" onClick={() => addToCart(id)}><Icon name="cart" />Add to cart</button>;
}
