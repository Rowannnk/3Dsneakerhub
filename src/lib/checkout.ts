import "server-only";
import type { User } from "./auth";
import { SHIPPING_THB } from "./catalog";
import { sql } from "./db";
import { closePayment, openPayment, readPayment, type PaymentState } from "./stripe";

// Stripe keeps a payment page open for at least 30 minutes.
const HOLD_MS = 31 * 60_000;
// Stripe's largest payment in baht.
const MAX_TOTAL_THB = 999_999;

export type Delivery = { name: string; phone: string; address: string };
type Refusal = "gone" | "own_pair" | "price_changed" | "too_much" | "payment_down";
type Wanted = { id: string; title: string; size_us: string; condition: string; price_thb: number; seller_id: string; status: string };

/** Holds every pair or none, then opens a payment page. */
export async function startCheckout(buyer: User, listingIds: string[], delivery: Delivery, totalSeen: number, origin: string): Promise<{ ok: true; url: string } | { ok: false; reason: Refusal }> {
  const unfinished = await sql<{ checkout_id: string }[]>`select distinct checkout_id from orders where buyer_id = ${buyer.id} and status = 'held'`;
  for (const { checkout_id } of unfinished) await closeCheckout(checkout_id);
  await settleExpired(listingIds);

  const expiresAt = new Date(Date.now() + HOLD_MS);
  const held = await hold(buyer.id, listingIds, delivery, totalSeen, expiresAt);
  if (!held.ok) return held;

  try {
    const lines = [...held.pairs.map((p) => ({ name: `${p.title}, US ${Number(p.size_us)}`, thb: p.price_thb })), { name: "Shipping", thb: held.pairs.length * SHIPPING_THB }];
    const { sessionId, url } = await openPayment({ checkoutId: held.checkoutId, email: buyer.email, lines, expiresAt, origin });
    await sql`update checkouts set stripe_session = ${sessionId} where id = ${held.checkoutId}`;
    return { ok: true, url };
  } catch (error) {
    console.error("No payment page", error);
    await release(held.checkoutId);
    return { ok: false, reason: "payment_down" };
  }
}

async function hold(buyerId: string, listingIds: string[], delivery: Delivery, totalSeen: number, expiresAt: Date) {
  type Held = { ok: true; checkoutId: string; pairs: Wanted[] } | { ok: false; reason: Refusal };
  try {
    return await sql.begin(async (tx): Promise<Held> => {
      // Always locked in the same order, so two buyers with the same pairs can't block each other.
      const pairs = await tx<Wanted[]>`
        select id, brand || ' ' || model as title, size_us, condition, price_thb, seller_id, status
        from listings where id = any(${listingIds}::uuid[]) order by id for update`;
      if (pairs.length !== listingIds.length || pairs.some((p) => p.status !== "active")) return { ok: false, reason: "gone" };
      if (pairs.some((p) => p.seller_id === buyerId)) return { ok: false, reason: "own_pair" };
      const total = pairs.reduce((sum, p) => sum + p.price_thb + SHIPPING_THB, 0);
      if (total !== totalSeen) return { ok: false, reason: "price_changed" };
      if (total > MAX_TOTAL_THB) return { ok: false, reason: "too_much" };

      const [checkout] = await tx<{ id: string }[]>`insert into checkouts ${tx({ ...delivery, buyer_id: buyerId, expires_at: expiresAt })} returning id`;
      await tx`insert into orders ${tx(pairs.map((p) => ({
        checkout_id: checkout.id, listing_id: p.id, buyer_id: buyerId, seller_id: p.seller_id,
        title: p.title, size_us: p.size_us, condition: p.condition, price_thb: p.price_thb, shipping_thb: SHIPPING_THB,
      })))}`;
      return { ok: true, checkoutId: checkout.id, pairs };
    });
  } catch (error) {
    if ((error as { constraint_name?: string }).constraint_name === "one_live_order") return { ok: false as const, reason: "gone" as const };
    throw error;
  }
}

/** Puts the pairs back on sale. Only for a checkout that can no longer be paid. */
const release = (checkoutId: string) => sql`
  delete from checkouts c where id = ${checkoutId} and not exists (select 1 from orders where checkout_id = c.id and status <> 'held')`;

/** The only place a payment becomes orders. It asks Stripe, so it can be called any number of times by anyone. */
export async function settleCheckout(checkoutId: string): Promise<"paid" | "open" | "released"> {
  const [checkout] = await sql<{ stripe_session: string | null; expired: boolean; waiting: boolean }[]>`
    select stripe_session, expires_at < now() as expired,
           exists (select 1 from orders where checkout_id = c.id and status = 'held') as waiting
    from checkouts c where id = ${checkoutId}`;
  if (!checkout) return "released";
  if (!checkout.waiting) return "paid";
  const payment: PaymentState = checkout.stripe_session
    ? await readPayment(checkout.stripe_session)
    : { state: checkout.expired ? "expired" : "open" };

  if (payment.state === "open") return "open";
  if (payment.state === "expired") {
    await release(checkoutId);
    return "released";
  }
  await sql.begin(async (tx) => {
    await tx`update checkouts set payment_intent = ${payment.paymentIntent} where id = ${checkoutId}`;
    await tx`update orders set status = 'paid', paid_at = now() where checkout_id = ${checkoutId} and status = 'held'`;
  });
  return "paid";
}

/** The buyer backed out. If they paid in the last moment, the payment wins. */
export async function closeCheckout(checkoutId: string) {
  const [checkout] = await sql<{ stripe_session: string | null }[]>`select stripe_session from checkouts where id = ${checkoutId}`;
  if (checkout?.stripe_session) await closePayment(checkout.stripe_session);
  return settleCheckout(checkoutId);
}

/** Settles holds whose time ran out, so no timer is needed. */
export async function settleExpired(listingIds: string[]) {
  const rows = await sql<{ checkout_id: string }[]>`
    select distinct o.checkout_id from orders o join checkouts c on c.id = o.checkout_id
    where o.listing_id = any(${listingIds}::uuid[]) and o.status = 'held' and c.expires_at < now()`;
  for (const { checkout_id } of rows) await settleCheckout(checkout_id);
}
