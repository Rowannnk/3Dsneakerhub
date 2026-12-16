"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { act, actionSchema } from "@/lib/orders";

export async function runAction(_: string | null, form: FormData): Promise<string | null> {
  const user = await currentUser();
  if (!user) redirect("/sign-in");
  const action = actionSchema.safeParse(Object.fromEntries(form));
  if (!action.success) return action.error.issues[0].message;
  const id = String(form.get("id"));
  const error = await act(id, user.id, action.data);
  revalidatePath("/", "layout");
  return error;
}
