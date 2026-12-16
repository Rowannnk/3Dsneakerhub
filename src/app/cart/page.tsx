import "./cart.css";
import type { Metadata } from "next";
import { Cart } from "./cart";

export const metadata: Metadata = { title: "Cart" };

export default function CartPage() {
  return (
    <>
      <h1>Cart</h1>
      <Cart />
    </>
  );
}
