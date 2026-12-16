import "server-only";
import { z } from "zod";
import type { Condition } from "./catalog";
import { sql } from "./db";
import { sendRefund } from "./refunds";
import type { RefundStatus } from "./stripe";

export type OrderStatus = "paid" | "shipped" | "received" | "cancelled" | "refunded";

export type OrderLine = {
  id: string;
  listing_id: string;
  title: string;
  size_us: string;
  price_thb: number;
  shipping_thb: number;
  status: OrderStatus;
  cover: string;
  problem: "open" | "accepted" | "rejected" | null;
};

export type Order = OrderLine & {
  condition: Condition;
  buyer_id: string;
  seller_id: string;
  buyer_name: string;
  seller_name: string;
  name: string;
  phone: string;
  address: string;
  courier: string | null;
  tracking: string | null;
  paid_at: Date;
  shipped_at: Date | null;
  received_at: Date | null;
  refund_id: string | null;
  refund_status: RefundStatus | null;
  reason: string | null;
  problem_photo: string | null;
  reply: string | null;
  can_report: boolean;
};

// A pair counts as received 14 days after it ships, even if the buyer forgets to say so.
const arrived = sql`(o.status = 'shipped' and o.shipped_at < now() - interval '14 days')`;
const line = sql`
  o.id, o.listing_id, o.title, o.size_us, o.price_thb, o.shipping_thb,
  case when ${arrived} then 'received' else o.status end as status,
  coalesce(l.cutout, (select file from photos p where p.listing_id = l.id and p.view = 'right')) as cover,
  (select status from problems where order_id = o.id) as problem`;

export const buyerOrders = (userId: string) => sql<OrderLine[]>`
  select ${line} from orders o join listings l on l.id = o.listing_id
  where o.buyer_id = ${userId} and o.status <> 'held' order by o.paid_at desc`;

export const sellerOrders = (userId: string) => sql<OrderLine[]>`
  select ${line} from orders o join listings l on l.id = o.listing_id
  where o.seller_id = ${userId} and o.status <> 'held' order by o.status = 'paid' desc, o.paid_at desc`;

export const checkoutOrders = (checkoutId: string) => sql<OrderLine[]>`
  select ${line} from orders o join listings l on l.id = o.listing_id where o.checkout_id = ${checkoutId} order by o.title`;

export async function ownCheckout(id: string, buyerId: string) {
  if (!z.uuid().safeParse(id).success) return false;
  return (await sql`select 1 from checkouts where id = ${id} and buyer_id = ${buyerId}`).length > 0;
}

/** Null unless this person bought or sold the pair. */
export async function getOrder(id: string, userId: string): Promise<Order | null> {
  if (!z.uuid().safeParse(id).success) return null;
  const [order] = await sql<Order[]>`
    select ${line}, o.condition, o.buyer_id, o.seller_id, b.name as buyer_name, s.name as seller_name,
           c.name, c.phone, c.address, o.courier, o.tracking, o.paid_at, o.shipped_at,
           case when ${arrived} then o.shipped_at + interval '14 days' else o.received_at end as received_at,
           o.refund_id, o.refund_status, pr.reason, pr.photo as problem_photo, pr.reply,
           (pr.order_id is null and (o.status = 'shipped' and not ${arrived}
             or coalesce(o.received_at, o.shipped_at + interval '14 days') > now() - interval '3 days')) as can_report
    from orders o join listings l on l.id = o.listing_id join checkouts c on c.id = o.checkout_id
      left join problems pr on pr.order_id = o.id join users b on b.id = o.buyer_id join users s on s.id = o.seller_id
    where o.id = ${id} and ${userId} in (o.buyer_id, o.seller_id) and o.status <> 'held'`;
  return order ?? null;
}

export const actionSchema = z.discriminatedUnion("do", [
  z.object({
    do: z.literal("ship"),
    courier: z.string().trim().min(1, "Enter the courier.").max(40),
    tracking: z.string().trim().min(1, "Enter the tracking number.").max(60),
  }),
  z.object({ do: z.literal("confirm") }),
  z.object({ do: z.literal("cancel") }),
  z.object({ do: z.literal("retry_refund") }),
  z.object({ do: z.literal("accept_report") }),
  z.object({ do: z.literal("reject_report"), reply: z.string().trim().min(1, "Say why you disagree.").max(600) }),
]);
export type OrderAction = z.infer<typeof actionSchema>;

/** What this person can do now. The page shows these, and `act` allows nothing else. */
export function allowedActions(order: Order, userId: string): (OrderAction["do"] | "report")[] {
  const isSeller = order.seller_id === userId;
  if (order.status === "paid") return isSeller ? ["ship", "cancel"] : ["cancel"];
  if (order.status === "shipped" || order.status === "received") {
    if (isSeller) return order.problem === "open" ? ["accept_report", "reject_report"] : [];
    const can: (OrderAction["do"] | "report")[] = [];
    if (order.status === "shipped" && order.problem !== "open") can.push("confirm");
    if (order.can_report) can.push("report");
    return can;
  }
  if (order.refund_status === "failed" || (order.refund_status === "pending" && !order.refund_id)) return ["retry_refund"];
  return [];
}

const TOO_LATE = "This order changed while you were here. Reload the page.";

/** Returns what went wrong, or null. */
export async function act(orderId: string, userId: string, action: OrderAction): Promise<string | null> {
  const order = await getOrder(orderId, userId);
  if (!order || !allowedActions(order, userId).includes(action.do)) return TOO_LATE;
  // Each change names the state it starts from, so pressing twice or both sides acting at once does it once.
  switch (action.do) {
    case "ship": {
      const done = await sql`update orders set status = 'shipped', shipped_at = now(), courier = ${action.courier}, tracking = ${action.tracking}
                             where id = ${orderId} and status = 'paid'`;
      return done.count ? null : TOO_LATE;
    }
    case "cancel": {
      const done = await sql.begin(async (tx) => {
        const ended = await tx`update orders set status = 'cancelled', ended_at = now(), refund_status = 'pending' where id = ${orderId} and status = 'paid'`;
        // A seller who cancels doesn't have the pair to sell.
        if (ended.count && order.seller_id === userId) await tx`update listings set status = 'off' where id = ${order.listing_id}`;
        return ended;
      });
      if (!done.count) return TOO_LATE;
      await sendRefund(sql, orderId);
      return null;
    }
    case "accept_report": {
      const done = await sql.begin(async (tx) => {
        const answered = await tx`update problems set status = 'accepted' where order_id = ${orderId} and status = 'open'`;
        if (!answered.count) return false;
        await tx`update orders set status = 'refunded', ended_at = now(), refund_status = 'pending' where id = ${orderId}`;
        await tx`update listings set status = 'off' where id = ${order.listing_id}`;
        return true;
      });
      if (!done) return TOO_LATE;
      await sendRefund(sql, orderId);
      return null;
    }
    case "reject_report": {
      const done = await sql`update problems set status = 'rejected', reply = ${action.reply} where order_id = ${orderId} and status = 'open'`;
      return done.count ? null : TOO_LATE;
    }
    case "retry_refund":
      await sendRefund(sql, orderId);
      return null;
    case "confirm": {
      const done = await sql`update orders set status = 'received', received_at = now() where id = ${orderId} and status = 'shipped'`;
      return done.count ? null : TOO_LATE;
    }
  }
}

export async function report(orderId: string, userId: string, reason: string, photo: string | null): Promise<string | null> {
  const order = await getOrder(orderId, userId);
  if (!order || !allowedActions(order, userId).includes("report")) return TOO_LATE;
  const done = await sql`insert into problems (order_id, reason, photo) values (${orderId}, ${reason}, ${photo}) on conflict do nothing`;
  return done.count ? null : TOO_LATE;
}
