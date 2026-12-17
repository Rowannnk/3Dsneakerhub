import "../cart/cart.css";
import Link from "next/link";
import { formatPrice } from "@/lib/catalog";
import type { OrderLine, OrderStatus } from "@/lib/orders";
import { sizedPhoto } from "@/lib/photo-sizes";

const BUYER: Record<OrderStatus, string> = {
  paid: "Paid, waiting for the seller to ship",
  shipped: "On its way",
  received: "Received",
  cancelled: "Cancelled",
  refunded: "Refunded",
};
const SELLER: Record<OrderStatus, string> = { ...BUYER, paid: "Ready to ship", shipped: "Shipped" };
export const statusText = (status: OrderStatus, as: "buyer" | "seller") => (as === "buyer" ? BUYER : SELLER)[status];

export function OrderLines({ orders, as }: { orders: OrderLine[]; as: "buyer" | "seller" }) {
  return (
    <ul className="lines order-lines">
      {orders.map((o) => (
        <li key={o.id}>
          {/* eslint-disable-next-line @next/next/no-img-element -- small, and already sized by the app */}
          <img src={`/files/${sizedPhoto(o.cover, 320)}`} alt="" />
          <div>
            <Link href={`/orders/${o.id}`}><strong>{o.title}</strong></Link>
            <span className="muted">US {Number(o.size_us)}</span>
            <span data-todo={(as === "seller" && (o.status === "paid" || o.problem === "open")) || undefined}>
              {o.problem === "open" ? (as === "seller" ? "Problem reported, waiting for your answer" : "Problem reported") : statusText(o.status, as)}
            </span>
          </div>
          <div className="line-end"><strong>{formatPrice(o.price + (as === "buyer" ? o.shipping : 0))}</strong></div>
        </li>
      ))}
    </ul>
  );
}
