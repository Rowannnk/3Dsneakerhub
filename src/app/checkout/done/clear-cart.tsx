"use client";
import { useEffect } from "react";
import { removeFromCart } from "@/lib/cart";

export function ClearCart({ ids }: { ids: string[] }) {
  useEffect(() => removeFromCart(ids), [ids]);
  return null;
}
