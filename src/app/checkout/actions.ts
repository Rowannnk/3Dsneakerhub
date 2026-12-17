"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { currentUser } from "@/lib/auth";
import { MAX_PAIRS } from "@/lib/catalog";
import { startCheckout } from "@/lib/checkout";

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
  payment_down: "The payment page couldn't be opened. Nothing was charged. Try again in a moment.",
};

export async function pay(_: string | null, form: FormData): Promise<string | null> {
  const user = await currentUser();
  if (!user) redirect("/sign-in?next=/checkout");
  const delivery = deliverySchema.safeParse(Object.fromEntries(form));
  if (!delivery.success) return delivery.error.issues[0].message;
  const cart = cartSchema.safeParse({ ids: [...new Set(form.getAll("id"))], total: form.get("total") });
  if (!cart.success) return REFUSALS.gone;

  const origin = (await headers()).get("origin")!;
  const result = await startCheckout(user, cart.data.ids, delivery.data, cart.data.total, origin);
  if (!result.ok) return REFUSALS[result.reason];
  redirect(result.url);
}
