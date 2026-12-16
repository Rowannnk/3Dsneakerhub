import "server-only";
import { z } from "zod";
import { release, reserve } from "./ai-budget";
import { VIEWS, type View } from "./catalog";
import { sql } from "./db";
import { checkJob, FalRefused, isLive, submitJob } from "./fal";
import { readStored, saveModel } from "./files";
import { deleteFiles } from "./storage";

const ENDPOINT = "tripo3d/h3.1/multiview-to-3d";
const COST_USD = isLive ? 0.3 : 0;
const MAX_ATTEMPTS = 3;
const GIVE_UP_AFTER = "15 minutes";

export type Model3d =
  | { status: "none" | "processing" }
  | { status: "ready"; url: string; isSample: boolean }
  | { status: "failed"; canRetry: boolean };

export type RequestResult = "started" | "user_limit" | "site_limit" | "unavailable";

const outputSchema = z.object({
  model_mesh: z.object({ url: z.url() }),
  model_urls: z.object({ glb: z.object({ url: z.url() }).nullish() }),
});

export async function getModel(listingId: string): Promise<Model3d> {
  const [row] = await sql<{ status: "processing" | "ready" | "failed"; url: string; is_sample: boolean; attempts: number }[]>`
    select status, url, is_sample, attempts from models_3d where listing_id = ${listingId}`;
  if (!row) return { status: "none" };
  if (row.status === "ready") return { status: "ready", url: row.url, isSample: row.is_sample };
  if (row.status === "failed") return { status: "failed", canRetry: row.attempts < MAX_ATTEMPTS };
  return { status: "processing" };
}

export async function requestModel(listingId: string, userId: string): Promise<RequestResult> {
  const budget = await reserve(userId, "3d", COST_USD);
  if (!budget.ok) return budget.reason;

  // One job per listing. A second click, or a listing out of retries, changes nothing.
  const [claimed] = await sql`
    insert into models_3d as m (listing_id, status, is_sample) values (${listingId}, 'processing', ${!isLive})
    on conflict (listing_id) do update
      set status = 'processing', is_sample = excluded.is_sample, attempts = m.attempts + 1,
          requested_at = now(), status_url = null, response_url = null, saving_since = null
      where m.status = 'failed' and m.attempts < ${MAX_ATTEMPTS}
    returning 1`;
  if (!claimed) {
    await release(budget.id);
    return "started";
  }

  try {
    const job = await submitJob(ENDPOINT, { image_urls: await photosAsData(listingId) });
    await sql`update models_3d set status_url = ${job.statusUrl}, response_url = ${job.responseUrl} where listing_id = ${listingId}`;
    return "started";
  } catch (error) {
    console.error("3D request failed", error);
    // After a timeout the job may exist and cost money, so only a clear refusal is refunded.
    const refused = error instanceof FalRefused;
    if (refused) await release(budget.id);
    await sql`update models_3d set status = 'failed', attempts = attempts - ${refused ? 1 : 0} where listing_id = ${listingId}`;
    return "unavailable";
  }
}

async function photosAsData(listingId: string) {
  const rows = await sql<{ view: View; file: string }[]>`select view, file from photos where listing_id = ${listingId}`;
  return Promise.all(VIEWS.map(async (view) => {
    const photo = await readStored(rows.find((r) => r.view === view)?.file ?? "");
    if (!photo) throw new Error(`Listing ${listingId} has no ${view} photo`);
    return `data:${photo.type};base64,${Buffer.from(await photo.file.arrayBuffer()).toString("base64")}`;
  }));
}

/** Moves a running job forward, then reports where it is. */
export async function refreshModel(listingId: string): Promise<Model3d> {
  await advance(listingId);
  return getModel(listingId);
}

async function advance(listingId: string) {
  const [row] = await sql<{ status_url: string | null; response_url: string; overdue: boolean; lost: boolean }[]>`
    select status_url, response_url,
           requested_at < now() - ${GIVE_UP_AFTER}::interval as overdue,
           status_url is null and requested_at < now() - interval '2 minutes' as lost
    from models_3d where listing_id = ${listingId} and status = 'processing'`;
  if (!row) return;
  const fail = (reason: unknown) => {
    console.error(`3D failed for ${listingId}`, reason);
    return sql`update models_3d set status = 'failed'
               where listing_id = ${listingId} and status = 'processing' and status_url is not distinct from ${row.status_url}`;
  };
  if (!row.status_url) {
    if (row.lost) await fail("The request never reached fal");
    return;
  }
  try {
    const job = await checkJob({ statusUrl: row.status_url, responseUrl: row.response_url });
    if (job.state === "failed") return void (await fail(job.reason));
    if (job.state === "done") {
      // Several people can wait for the same model. Only one of their requests saves it.
      const [mine] = await sql`
        update models_3d set saving_since = now()
        where listing_id = ${listingId} and status = 'processing' and status_url = ${row.status_url}
          and (saving_since is null or saving_since < now() - interval '5 minutes') returning 1`;
      if (!mine) return;
      const file = await fetchModel(job.output).catch(async (error) => {
        await sql`update models_3d set saving_since = null where listing_id = ${listingId} and status_url = ${row.status_url}`;
        throw error;
      });
      if (!file) return void (await fail("The result wasn't a usable GLB"));
      const [saved] = await sql`
        update models_3d set status = 'ready', url = ${`/files/${file}`}
        where listing_id = ${listingId} and status = 'processing' and status_url = ${row.status_url} returning 1`;
      if (!saved) await deleteFiles([file]);
      return;
    }
  } catch (error) {
    console.error(`3D check for ${listingId} will be tried again`, error);
  }
  if (row.overdue) await fail(`No result after ${GIVE_UP_AFTER}`);
}

async function fetchModel(output: unknown) {
  const parsed = outputSchema.safeParse(output);
  if (!parsed.success) return null;
  const { model_urls, model_mesh } = parsed.data;
  const response = await fetch(model_urls.glb?.url ?? model_mesh.url, { signal: AbortSignal.timeout(120_000), cache: "no-store" });
  if (!response.ok) throw new Error(`Model download: ${response.status}`);
  return saveModel(Buffer.from(await response.arrayBuffer()));
}
