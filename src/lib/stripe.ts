// The only file that talks to Stripe. Scripts import it too, so it can't use "server-only" or "@/" paths.
import Stripe from "stripe";
import { stripeKey } from "./config.ts";

// Without a key, a small stand-in in Docker plays Stripe. Online there is no stand-in, so payments are off.
const stripe = stripeKey
  ? new Stripe(stripeKey, { timeout: 20_000 })
  : process.env.VERCEL
    ? null
    : new Stripe("sk_test_fake", { host: "127.0.0.1", port: 5438, protocol: "http", timeout: 5_000 });

export const canPay = stripe !== null;

function client() {
  if (!stripe) throw new Error("STRIPE_SECRET_KEY isn't set.");
  return stripe;
}

// Stripe counts baht in hundredths.
const toStripe = (thb: number) => thb * 100;

type Payment = { checkoutId: string; email: string; lines: { name: string; thb: number }[]; expiresAt: Date; origin: string };

export async function openPayment({ checkoutId, email, lines, expiresAt, origin }: Payment) {
  const session = await client().checkout.sessions.create({
    mode: "payment",
    allowed_payment_method_types: ["card"],
    wallet_options: { link: { display: "never" } },
    customer_email: email,
    line_items: lines.map(({ name, thb }) => ({ quantity: 1, price_data: { currency: "thb", unit_amount: toStripe(thb), product_data: { name } } })),
    expires_at: Math.floor(expiresAt.getTime() / 1000),
    success_url: `${origin}/checkout/done?id=${checkoutId}`,
    cancel_url: `${origin}/checkout/back?id=${checkoutId}`,
  });
  if (!session.url) throw new Error("Stripe gave no payment page");
  return { sessionId: session.id, url: session.url };
}

export type PaymentState = { state: "open" } | { state: "expired" } | { state: "paid"; paymentIntent: string };

export async function readPayment(sessionId: string): Promise<PaymentState> {
  const session = await client().checkout.sessions.retrieve(sessionId);
  if (session.status === "complete" && session.payment_status === "paid") return { state: "paid", paymentIntent: String(session.payment_intent) };
  return { state: session.status === "expired" ? "expired" : "open" };
}

/** Closes a payment page. Does nothing when it is already paid or closed. */
export async function closePayment(sessionId: string) {
  try {
    await client().checkout.sessions.expire(sessionId);
  } catch (error) {
    if (!(error instanceof Stripe.errors.StripeInvalidRequestError)) throw error;
  }
}

export type RefundStatus = "pending" | "done" | "failed";
const refundStatus = (status: string | null): RefundStatus =>
  status === "succeeded" ? "done" : status === "failed" || status === "canceled" ? "failed" : "pending";

export async function createRefund(paymentIntent: string, thb: number, idempotencyKey: string) {
  const refund = await client().refunds.create({ payment_intent: paymentIntent, amount: toStripe(thb) }, { idempotencyKey });
  return { id: refund.id, status: refundStatus(refund.status) };
}

export const readRefund = async (id: string) => refundStatus((await client().refunds.retrieve(id)).status);
