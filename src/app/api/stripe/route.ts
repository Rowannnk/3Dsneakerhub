import { z } from "zod";
import { settleCheckout } from "@/lib/checkout";
import { sql } from "@/lib/db";

const eventSchema = z.object({ data: z.object({ object: z.object({ id: z.string() }) }) });

/**
 * Stripe calls this when a payment page is paid or closed. The message is only a hint to go and ask Stripe,
 * so a made-up one changes nothing. Messages about anything that isn't ours are ignored.
 */
export async function POST(request: Request) {
  const event = eventSchema.safeParse(await request.json().catch(() => null));
  if (!event.success) return new Response("Not a Stripe message", { status: 400 });
  const [checkout] = await sql<{ id: string }[]>`select id from checkouts where stripe_session = ${event.data.data.object.id}`;
  if (checkout) await settleCheckout(checkout.id);
  return new Response("ok");
}
