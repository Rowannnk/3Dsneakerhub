"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { currentUser } from "@/lib/auth";
import { editSchema } from "@/lib/listing-input";
import { changeListing } from "@/lib/listings";

export async function editListing(_: string | null, form: FormData): Promise<string | null> {
  const user = await currentUser();
  if (!user) redirect("/sign-in");
  const id = z.uuid().parse(form.get("id"));
  const parsed = editSchema.safeParse({ ...Object.fromEntries(form), defects: JSON.parse(String(form.get("defects"))) });
  if (!parsed.success) return parsed.error.issues[0].message;
  const { defects, ...listing } = parsed.data;
  const changed = await changeListing(id, user.id, async (tx) => {
    await tx`update listings set ${tx(listing)} where id = ${id}`;
    await tx`delete from defects where listing_id = ${id} and source = 'seller'`;
    if (defects.length) await tx`insert into defects ${tx(defects.map((d) => ({ ...d, listing_id: id, source: "seller" })))}`;
  });
  if (!changed) return "Someone is buying this pair, so it can't be changed now.";
  revalidatePath("/", "layout");
  redirect(`/sneakers/${id}`);
}
