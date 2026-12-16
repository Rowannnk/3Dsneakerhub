// Sends an order's money back. scripts/refund.mjs imports this file too.
import type { Sql } from "postgres";
import { createRefund, readRefund } from "./stripe.ts";

type Row = { refund_id: string | null; refund_status: "pending" | "done" | "failed" | null; amount: number; payment_intent: string };

/**
 * The order must already be marked as ended with its refund pending. Safe to repeat: the key below makes Stripe
 * answer a second try with the first refund, until that one has failed.
 */
export async function sendRefund(sql: Sql, orderId: string) {
  const [row] = await sql<Row[]>`
    select o.refund_id, o.refund_status, o.price_thb + o.shipping_thb as amount, c.payment_intent
    from orders o join checkouts c on c.id = o.checkout_id where o.id = ${orderId}`;
  if (!row.refund_status || row.refund_status === "done") return;
  if (row.refund_status === "pending" && row.refund_id) return checkRefund(sql, row.refund_id);
  try {
    const refund = await createRefund(row.payment_intent, row.amount, `refund-${orderId}-${row.refund_id ?? "first"}`);
    await sql`update orders set refund_id = ${refund.id}, refund_status = ${refund.status} where id = ${orderId}`;
  } catch (error) {
    // Stays pending without an id, so the order page offers to try again.
    console.error(`No refund for order ${orderId}`, error);
  }
}

/** A refund can take days, and can still fail after Stripe accepted it. */
export async function checkRefund(sql: Sql, refundId: string) {
  await sql`update orders set refund_status = ${await readRefund(refundId)} where refund_id = ${refundId}`;
}
