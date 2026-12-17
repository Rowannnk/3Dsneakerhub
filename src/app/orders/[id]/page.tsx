import "../../cart/cart.css";
import "./order.css";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Icon } from "@/components/icons";
import { currentUser } from "@/lib/auth";
import { CONDITIONS, formatPrice } from "@/lib/catalog";
import { allowedActions, getOrder } from "@/lib/orders";
import { sizedPhoto } from "@/lib/photo-sizes";
import { statusText } from "../order-lines";
import { ActionForm } from "./order-actions";
import { ReportForm } from "./report-form";

export const metadata: Metadata = { title: "Order" };

const REFUNDS = {
  done: (amount: string) => `${amount} went back to the buyer's card. Banks can take 5 to 10 days to show it.`,
  pending: (amount: string) => `${amount} is on its way back to the buyer's card.`,
  failed: (amount: string) => `${amount} couldn't be sent back to the buyer's card.`,
};

const day = (date: Date) => date.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Europe/Madrid" });

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  if (!user) redirect(`/sign-in?next=/orders/${id}`);
  const order = await getOrder(id, user.id);
  if (!order) notFound();

  const as = order.seller_id === user.id ? "seller" : "buyer";
  const can = allowedActions(order, user.id);
  const steps = [["Paid", order.paid_at], ["Shipped", order.shipped_at], ["Received", order.received_at]] as const;
  const ended = order.status === "cancelled" || order.status === "refunded";

  return (
    <>
      <Link href={as === "seller" ? "/my?tab=sales" : "/my?tab=buying"} className="back"><Icon name="back" />{as === "seller" ? "My sales" : "My orders"}</Link>
      <h1>{order.title}</h1>
      <p className="muted">{statusText(order.status, as)}</p>
      <div className="order">
        <div>
          {!ended && (
            <ol className="progress">
              {steps.map(([name, date]) => <li key={name} data-done={date ? "" : undefined}><strong>{name}</strong>{date && <span>{day(date)}</span>}</li>)}
            </ol>
          )}
          {order.refund_status && (
            <section className="summary">
              <h2>Refund</h2>
              <p>{REFUNDS[order.refund_status](formatPrice(order.price + order.shipping))}</p>
              {can.includes("retry_refund") && <ActionForm orderId={id} action="retry_refund" label="Try the refund again" />}
            </section>
          )}
          {order.tracking && (
            <section className="summary">
              <h2>Tracking</h2>
              <p><strong>{order.courier}</strong><br />{order.tracking}</p>
            </section>
          )}
          {order.reason && (
            <section className="summary">
              <h2>{as === "seller" ? `${order.buyer_name} reported a problem` : "You reported a problem"}</h2>
              <p className="delivery">{order.reason}</p>
              {/* eslint-disable-next-line @next/next/no-img-element -- already shrunk by the buyer's browser */}
              {order.problem_photo && <img src={`/files/${order.problem_photo}`} alt="The problem" className="problem-photo" />}
              {order.problem === "open" && as === "buyer" && <p className="muted">Waiting for the seller&apos;s answer.</p>}
              {order.reply && <p className="delivery"><strong>{order.seller_name} disagreed:</strong> {order.reply}</p>}
              {order.problem === "rejected" && !ended && <p className="muted">SneakerX will look at both sides and decide.</p>}
              {can.includes("accept_report") && (
                <>
                  <ActionForm orderId={id} action="accept_report" label="Accept and refund" confirmText="Refund the buyer in full? You can't undo this." />
                  <ActionForm orderId={id} action="reject_report" label="Disagree" light>
                    <label>Why you disagree<textarea name="reply" rows={3} required maxLength={600} /></label>
                  </ActionForm>
                </>
              )}
            </section>
          )}
          {can.includes("ship") && (
            <section className="summary">
              <h2>Ship this pair</h2>
              <ActionForm orderId={id} action="ship" label="Mark as shipped">
                <label>Courier<input name="courier" required maxLength={40} placeholder="Correos" /></label>
                <label>Tracking number<input name="tracking" required maxLength={60} /></label>
              </ActionForm>
            </section>
          )}
          {can.includes("confirm") && (
            <section className="summary">
              <h2>Has it arrived?</h2>
              <p className="muted">If you don&apos;t answer, it counts as received 14 days after it shipped.</p>
              <ActionForm orderId={id} action="confirm" label="I received it" />
            </section>
          )}
          {can.includes("report") && <ReportForm orderId={id} />}
          {(as === "buyer" || !ended) && (
            <section className="summary">
              <h2>Deliver to</h2>
              <p className="delivery">{order.name}{"\n"}{order.phone}{"\n"}{order.address}</p>
            </section>
          )}
        </div>
        <aside className="summary">
          <Link href={`/sneakers/${order.listing_id}`} className="order-photo paper">
            {/* eslint-disable-next-line @next/next/no-img-element -- already sized by the app */}
            <img src={`/files/${sizedPhoto(order.cover, 640)}`} alt={order.title} />
          </Link>
          <p className="muted">US {Number(order.size_us)}, {CONDITIONS[order.condition].toLowerCase()}<br />{as === "seller" ? `Bought by ${order.buyer_name}` : `Sold by ${order.seller_name}`}</p>
          <dl className="total">
            <dt>Pair</dt><dd>{formatPrice(order.price)}</dd>
            <dt>Shipping</dt><dd>{formatPrice(order.shipping)}</dd>
            <dt>Total</dt><dd>{formatPrice(order.price + order.shipping)}</dd>
          </dl>
          {can.includes("cancel") && (
            <ActionForm orderId={id} action="cancel" label="Cancel and refund" light
              confirmText={as === "seller" ? "Cancel this sale? The buyer gets all their money back, and the pair goes off sale." : "Cancel this order? You get all your money back, and the pair goes back on sale."} />
          )}
          {as === "seller" && !ended && <p className="muted">Payout pending. SneakerX is a demo, so sellers aren&apos;t paid real money.</p>}
        </aside>
      </div>
    </>
  );
}
