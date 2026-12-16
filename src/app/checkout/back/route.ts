import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { closeCheckout } from "@/lib/checkout";
import { ownCheckout } from "@/lib/orders";

/** Stripe's "back" link. Releases the pairs at once instead of after 30 minutes. */
export async function GET(request: Request) {
  const user = await currentUser();
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (user && (await ownCheckout(id, user.id)) && (await closeCheckout(id)) === "paid") redirect(`/checkout/done?id=${id}`);
  redirect("/cart");
}
