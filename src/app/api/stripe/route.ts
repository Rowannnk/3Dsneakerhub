import { z } from "zod";
import { settleCheckout } from "@/lib/checkout";
import { sql } from "@/lib/db";
import { checkRefund } from "@/lib/refunds";

const eventSchema = z.object({ data: z.object({ object: z.object({ id: z.string() }) }) });

/**
 * Stripe calls this when a payment page is paid or closed, or a refund changes. The message is only a hint to go and ask Stripe,
 * so a made-up one changes nothing. Messages about anything that isn't ours are ignored.
 */
export async function POST(request: Request) {
  const event = eventSchema.safeParse(await request.json().catch(() => null));
  if (!event.success) return new Response("Not a Stripe message", { status: 400 });
  const { id } = event.data.data.object;
  const [checkout] = await sql<{ id: string }[]>`select id from checkouts where stripe_session = ${id}`;
  if (checkout) await settleCheckout(checkout.id);
  const [refunded] = await sql<{ refund_id: string }[]>`select refund_id from orders where refund_id = ${id}`;
  if (refunded) await checkRefund(sql, refunded.refund_id);
  return new Response("ok");
}
