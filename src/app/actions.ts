"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { checkPassword, clearFailures, currentUser, endSession, hashPassword, isBlocked, recordFailure, startSession } from "@/lib/auth";
import { sql } from "@/lib/db";
import { changeListing } from "@/lib/listings";
import { safePath } from "@/lib/next-path";
import { setSaved } from "@/lib/saved";
import { deleteFiles } from "@/lib/storage";
import { requestModel, type RequestResult } from "@/lib/model-3d";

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
    if (await isBlocked(email)) return { error: "Too many wrong passwords. Wait 15 minutes, then try again." };
    const [user] = await sql<{ id: string; password_hash: string }[]>`
      select id, password_hash from users where email = ${email}`;
    if (!user || !checkPassword(password, user.password_hash)) {
      await recordFailure(email);
      return { error: "Wrong email or password." };
    }
    await clearFailures(email);
    await startSession(user.id);
  }
  redirect(safePath(form.get("next")));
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
  return { id, userId: user.id };
}

export async function toggleSaved(form: FormData) {
  const id = z.uuid().parse(form.get("id"));
  const user = await currentUser();
  if (!user) redirect(`/sign-in?next=/sneakers/${id}`);
  await setSaved(user.id, id, form.get("save") === "yes");
  revalidatePath("/", "layout");
}

export async function setStatus(form: FormData) {
  const { id, userId } = await ownListing(form);
  const status = z.enum(["active", "off"]).parse(form.get("status"));
  await changeListing(id, userId, (tx) => tx`update listings set status = ${status} where id = ${id}`);
  revalidatePath("/", "layout");
}

export async function deleteListing(form: FormData) {
  const { id, userId } = await ownListing(form);
  let files: string[] = [];
  await changeListing(id, userId, async (tx) => {
    // Buyers still need to see what they bought.
    const [ordered] = await tx`select 1 from orders where listing_id = ${id}`;
    if (ordered) return;
    const rows = await tx<{ file: string }[]>`
      select file from photos where listing_id = ${id}
      union all select cutout from listings where id = ${id} and cutout is not null
      union all select replace(url, '/files/', '') from models_3d where listing_id = ${id} and url like '/files/%'`;
    await tx`delete from listings where id = ${id}`;
    files = rows.map((r) => r.file);
  });
  await deleteFiles(files);
  revalidatePath("/", "layout");
}

const MODEL_ERRORS: Record<Exclude<RequestResult, "started">, string> = {
  user_limit: "You've reached today's limit for 3D previews. Try again tomorrow.",
  site_limit: "3D previews are paused for now. Your listing works fine without one.",
  unavailable: "The 3D service isn't available right now. Try again later.",
};

export async function make3d(_: string | null, form: FormData): Promise<string | null> {
  const { id, userId } = await ownListing(form);
  const result = await requestModel(id, userId);
  revalidatePath(`/sneakers/${id}`);
  return result === "started" ? null : MODEL_ERRORS[result];
}
