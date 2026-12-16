"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { requestReset, resetPassword } from "@/lib/password-reset";

export type ResetState = { sent: true } | { error: string } | null;

export async function askForReset(_: ResetState, form: FormData): Promise<ResetState> {
  const email = z.email().trim().toLowerCase().safeParse(form.get("email"));
  if (!email.success) return { error: "Enter a valid email." };
  // The emailed link must never point at an address a stranger chose.
  const site = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const origin = site ? `https://${site}` : (await headers()).get("origin")!;
  // Sent after the answer, so the time it takes doesn't show whether the account exists.
  after(() => requestReset(email.data, origin).catch((error) => console.error("No reset email", error)));
  return { sent: true };
}

export async function choosePassword(_: string | null, form: FormData): Promise<string | null> {
  const password = z.string().min(8).max(200).safeParse(form.get("password"));
  if (!password.success) return "Use at least 8 characters for the password.";
  if (!(await resetPassword(String(form.get("token")), password.data))) return "This link is too old or was already used. Ask for a new one.";
  redirect("/my");
}
