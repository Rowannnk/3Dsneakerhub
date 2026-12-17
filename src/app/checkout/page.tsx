import "../cart/cart.css";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { canPay } from "@/lib/stripe";
import { CheckoutForm } from "./checkout-form";

export const metadata: Metadata = { title: "Check out" };

export default async function CheckoutPage() {
  const user = await currentUser();
  if (!user) redirect("/sign-in?next=/checkout");
  return (
    <>
      <h1>Check out</h1>
      {canPay ? <CheckoutForm userId={user.id} /> : <p className="notice">Payments aren&apos;t set up on this site yet.</p>}
    </>
  );
}
