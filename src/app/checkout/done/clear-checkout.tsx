"use client";
import { useEffect } from "react";
import { removeFromCart } from "@/lib/cart";
import { clearDelivery } from "@/lib/delivery-draft";

/** Once it's paid, the cart and the typed address have done their job. */
export function ClearCheckout({ ids, userId }: { ids: string[]; userId: string }) {
  useEffect(() => {
    removeFromCart(ids);
    clearDelivery(userId);
  }, [ids, userId]);
  return null;
}
