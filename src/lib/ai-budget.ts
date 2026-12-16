import "server-only";
import { sql } from "./db";

const DAILY_PER_USER = { "3d": 3, check: 10 } as const;
// Total real spend allowed, ever. Raise it when you add credit.
const BUDGET_USD = Number(process.env.AI_BUDGET_USD ?? 4);

export type Reservation = { ok: true; id: string } | { ok: false; reason: "user_limit" | "site_limit" };

/** Call before every AI request. The lock stops two requests at once from both taking the last of the budget. */
export function reserve(userId: string, kind: keyof typeof DAILY_PER_USER, costUsd: number): Promise<Reservation> {
  return sql.begin(async (tx): Promise<Reservation> => {
    await tx`select pg_advisory_xact_lock(1)`;
    const [used] = await tx<{ today: number; spent: number }[]>`
      select count(*) filter (where user_id = ${userId} and kind = ${kind} and created_at > now() - interval '1 day')::int as today,
             coalesce(sum(cost_usd), 0)::float as spent
      from ai_requests`;
    if (used.today >= DAILY_PER_USER[kind]) return { ok: false, reason: "user_limit" };
    if (costUsd > 0 && used.spent + costUsd > BUDGET_USD) return { ok: false, reason: "site_limit" };
    const [row] = await tx<{ id: string }[]>`
      insert into ai_requests (user_id, kind, cost_usd) values (${userId}, ${kind}, ${costUsd}) returning id`;
    return { ok: true, id: row.id };
  });
}

/** Replaces the amount held back with the real cost. */
export const settle = (id: string, costUsd: number) => sql`update ai_requests set cost_usd = ${costUsd} where id = ${id}`;

/** Only for requests that certainly weren't started. */
export const release = (id: string) => sql`delete from ai_requests where id = ${id}`;
