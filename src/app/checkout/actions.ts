"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { currentUser } from "@/lib/auth";
import { MAX_PAIRS } from "@/lib/catalog";
import { startCheckout, type Delivery } from "@/lib/checkout";

const deliverySchema = z.object({
  name: z.string().trim().min(1, "Enter the name for the delivery.").max(80),
  phone: z.string().trim().regex(/^[+0-9][0-9 -]{7,19}$/, "Enter a phone number the courier can call."),
  address: z.string().trim().min(10, "Enter the full address.").max(400),
});
const cartSchema = z.object({ ids: z.array(z.uuid()).min(1).max(MAX_PAIRS), total: z.coerce.number().int() });

const REFUSALS = {
  gone: "Someone else is buying one of these pairs, or it's no longer for sale. Check your cart.",
  own_pair: "You can't buy your own pair.",
  price_changed: "A price changed while you were here. Check the new total, then try again.",
  too_much: "One payment can't be over ฿999,999. Buy these pairs separately.",
  payment_down: "The payment page couldn't be opened. Nothing was charged. Try again in a moment.",
};

export type CheckoutState = { error: string; delivery: Partial<Delivery> } | null;

export async function pay(_: CheckoutState, form: FormData): Promise<CheckoutState> {
  const user = await currentUser();
  if (!user) redirect("/sign-in?next=/checkout");
  const entered = { name: String(form.get("name") ?? ""), phone: String(form.get("phone") ?? ""), address: String(form.get("address") ?? "") };
  const delivery = deliverySchema.safeParse(entered);
  if (!delivery.success) return { error: delivery.error.issues[0].message, delivery: entered };
  const cart = cartSchema.safeParse({ ids: [...new Set(form.getAll("id"))], total: form.get("total") });
  if (!cart.success) return { error: REFUSALS.gone, delivery: entered };

  const origin = (await headers()).get("origin")!;
  const result = await startCheckout(user, cart.data.ids, delivery.data, cart.data.total, origin);
  if (!result.ok) return { error: REFUSALS[result.reason], delivery: entered };
  redirect(result.url);
}
