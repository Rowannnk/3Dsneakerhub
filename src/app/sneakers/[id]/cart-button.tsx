"use client";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { addToCart, useCart } from "@/lib/cart";

export function CartButton({ id }: { id: string }) {
  const inCart = useCart()?.includes(id);
  if (inCart) return <Link href="/cart" className="button"><Icon name="cart" />View cart</Link>;
  return <button className="button" onClick={() => addToCart(id)}><Icon name="cart" />Add to cart</button>;
}
