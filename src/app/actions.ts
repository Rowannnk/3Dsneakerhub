"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { checkPassword, currentUser, endSession, hashPassword, startSession } from "@/lib/auth";
import { sql } from "@/lib/db";
import { requestModel } from "@/lib/model-3d";

const credentials = z.object({
  email: z.email("Enter a valid email.").trim().toLowerCase(),
  password: z.string().min(8, "Use at least 8 characters for the password.").max(200),
});

export type AuthState = { error: string } | null;

export async function authenticate(_: AuthState, form: FormData): Promise<AuthState> {
  const parsed = credentials.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { email, password } = parsed.data;

  if (form.get("mode") === "create") {
    const name = String(form.get("name") ?? "").trim().slice(0, 60);
    if (!name) return { error: "Enter your name." };
    const [user] = await sql<{ id: string }[]>`
      insert into users (email, name, password_hash) values (${email}, ${name}, ${hashPassword(password)})
      on conflict (email) do nothing returning id`;
    if (!user) return { error: "That email already has an account. Sign in instead." };
    await startSession(user.id);
  } else {
    const [user] = await sql<{ id: string; password_hash: string }[]>`
      select id, password_hash from users where email = ${email}`;
    if (!user || !checkPassword(password, user.password_hash)) return { error: "Wrong email or password." };
    await startSession(user.id);
  }
  redirect(form.get("next") === "/sell" ? "/sell" : "/my");
}

export async function signOut() {
  await endSession();
  redirect("/");
}

async function ownListing(form: FormData) {
  const user = await currentUser();
  if (!user) redirect("/sign-in");
  const id = z.uuid().parse(form.get("id"));
  const [row] = await sql`select 1 from listings where id = ${id} and seller_id = ${user.id}`;
  if (!row) throw new Error("This listing isn't yours.");
  return id;
}

export async function setStatus(form: FormData) {
  const id = await ownListing(form);
  const status = z.enum(["active", "sold"]).parse(form.get("status"));
  await sql`update listings set status = ${status} where id = ${id}`;
  revalidatePath("/", "layout");
}

export async function make3d(form: FormData) {
  const id = await ownListing(form);
  await requestModel(id);
  revalidatePath(`/sneakers/${id}`);
}
