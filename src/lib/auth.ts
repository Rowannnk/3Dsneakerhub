import "server-only";
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { cache } from "react";
import { sql } from "./db";

const COOKIE = "sneakerx_session";
const DAYS = 30;
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export type User = { id: string; email: string; name: string };

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
}

const MAX_FAILURES = 10;

/** Ten wrong passwords for one email block it for 15 minutes, so passwords can't be guessed by brute force. */
export async function isBlocked(email: string) {
  await sql`delete from failed_sign_ins where created_at < now() - interval '15 minutes'`;
  const [row] = await sql<{ n: number }[]>`select count(*)::int as n from failed_sign_ins where email = ${email}`;
  return row.n >= MAX_FAILURES;
}
export const recordFailure = (email: string) => sql`insert into failed_sign_ins (email) values (${email})`;
export const clearFailures = (email: string) => sql`delete from failed_sign_ins where email = ${email}`;

export function checkPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(":");
  return timingSafeEqual(scryptSync(password, salt, 64), Buffer.from(hash, "hex"));
}

export async function startSession(userId: string) {
  await sql`delete from sessions where expires_at < now()`;
  const token = randomBytes(32).toString("hex");
  await sql`insert into sessions (token_hash, user_id, expires_at)
            values (${hashToken(token)}, ${userId}, now() + make_interval(days => ${DAYS}))`;
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: DAYS * 86400,
  });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await sql`delete from sessions where token_hash = ${hashToken(token)}`;
  jar.delete(COOKIE);
}

/** Read once per page, however many parts of it ask. */
export const currentUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const [user] = await sql<User[]>`
    select u.id, u.email, u.name from sessions s join users u on u.id = s.user_id
    where s.token_hash = ${hashToken(token)} and s.expires_at > now()`;
  return user ?? null;
});
