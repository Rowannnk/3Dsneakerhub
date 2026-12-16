import "server-only";
import { randomBytes } from "node:crypto";
import { clearFailures, hashPassword, hashToken, startSession } from "./auth";
import { sql } from "./db";
import { sendMail } from "./mail";

const MAX_PER_HOUR = 3;

/** Says nothing about whether the account exists. The page must not either. */
export async function requestReset(email: string, origin: string) {
  const [user] = await sql<{ id: string; recent: number }[]>`
    select id, (select count(*)::int from password_resets r where r.user_id = u.id and r.created_at > now() - interval '1 hour') as recent
    from users u where email = ${email}`;
  if (!user || user.recent >= MAX_PER_HOUR) return;
  const token = randomBytes(32).toString("hex");
  await sql`insert into password_resets (token_hash, user_id) values (${hashToken(token)}, ${user.id})`;
  await sendMail(email, "Reset your SneakerX password", `Open this link to choose a new password. It works once, for 30 minutes.

${origin}/reset-password?token=${token}

If you didn't ask for this, ignore this email. Your password stays the same.`);
}

/** Changes the password, signs out every device, and signs in this one. False when the link is old, used or made up. */
export async function resetPassword(token: string, password: string): Promise<boolean> {
  const user = await sql.begin(async (tx) => {
    const [link] = await tx<{ user_id: string }[]>`
      delete from password_resets where token_hash = ${hashToken(token)} and created_at > now() - interval '30 minutes' returning user_id`;
    if (!link) return null;
    await tx`delete from password_resets where user_id = ${link.user_id}`;
    await tx`delete from sessions where user_id = ${link.user_id}`;
    const [row] = await tx<{ id: string; email: string }[]>`update users set password_hash = ${hashPassword(password)} where id = ${link.user_id} returning id, email`;
    return row;
  });
  if (!user) return false;
  await clearFailures(user.email);
  await startSession(user.id);
  return true;
}
