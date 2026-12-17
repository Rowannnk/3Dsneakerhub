import "../../cart/cart.css";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { settleCheckout } from "@/lib/checkout";
import { checkoutOrders, ownCheckout } from "@/lib/orders";
import { StatePage } from "../../state-page";
import { OrderLines } from "../../orders/order-lines";
import { ClearCheckout } from "./clear-checkout";

export const metadata: Metadata = { title: "Your order" };

export default async function Done({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id = "" } = await searchParams;
  const user = await currentUser();
  if (!user) redirect("/sign-in");
  const result = (await ownCheckout(id, user.id)) ? await settleCheckout(id) : "released";

  if (result === "open") {
    return (
      <StatePage title="Waiting for your payment">
        <p>Stripe hasn&apos;t confirmed it yet. This usually takes a few seconds.</p>
        {/* A full page load, so Stripe is asked again. */}
        <a href={`/checkout/done?id=${id}`} className="button">Check again</a>
      </StatePage>
    );
  }
  if (result === "released") {
    return (
      <StatePage title="This payment wasn't completed">
        <p>You weren&apos;t charged, and the pairs are back on sale.</p>
        <Link href="/cart" className="button">Back to your cart</Link>
      </StatePage>
    );
  }
  const orders = await checkoutOrders(id);
  return (
    <>
      <ClearCheckout ids={orders.map((o) => o.listing_id)} userId={user.id} />
      <h1>Thank you, it&apos;s yours</h1>
      <p className="muted">{orders.length === 1 ? "The seller can see your order and will ship it." : "Each pair is its own order, because they may come from different sellers."}</p>
      <OrderLines orders={orders} as="buyer" />
      <div className="actions">
        <Link href={orders.length === 1 ? `/orders/${orders[0].id}` : "/my?tab=buying"} className="button">{orders.length === 1 ? "See your order" : "See your orders"}</Link>
        <Link href="/browse" className="button light">Keep browsing</Link>
      </div>
    </>
  );
}
