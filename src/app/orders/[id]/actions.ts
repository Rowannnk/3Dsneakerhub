"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { currentUser } from "@/lib/auth";
import { readPhoto, savePhoto } from "@/lib/files";
import { act, actionSchema, report } from "@/lib/orders";
import { deleteFiles } from "@/lib/storage";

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

export async function reportProblem(form: FormData): Promise<string | null> {
  const user = await currentUser();
  if (!user) redirect("/sign-in");
  const reason = z.string().trim().min(1, "Say what's wrong.").max(600).safeParse(form.get("reason"));
  if (!reason.success) return reason.error.issues[0].message;
  const photo = form.has("photo") ? await readPhoto(form.get("photo")) : null;
  if (form.has("photo") && !photo) return "That photo couldn't be read. Try another one.";
  const file = photo && (await savePhoto(photo));
  const error = await report(String(form.get("id")), user.id, reason.data, file);
  if (error && file) await deleteFiles([file]);
  revalidatePath("/", "layout");
  return error;
}
