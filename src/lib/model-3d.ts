import "server-only";
import { sql } from "./db";

/**
 * Stand-in for a photos-to-3D service. Every listing gets the same sample shoe after a short wait.
 * To use a real service, send the photos in requestModel and check the job in getModel.
 */
const SAMPLE_URL = "/samples/shoe.glb";
const FAKE_WAIT_SECONDS = 5;

export type Model3d = { status: "none" | "processing" | "ready"; url: string | null; isSample: boolean };

export async function requestModel(listingId: string) {
  await sql`insert into models_3d (listing_id, status, is_sample)
            values (${listingId}, 'processing', true) on conflict do nothing`;
}

export async function getModel(listingId: string): Promise<Model3d> {
  await sql`update models_3d set status = 'ready', url = ${SAMPLE_URL}
            where listing_id = ${listingId} and status = 'processing'
              and requested_at < now() - make_interval(secs => ${FAKE_WAIT_SECONDS})`;
  const [row] = await sql<{ status: "processing" | "ready"; url: string | null; is_sample: boolean }[]>`
    select status, url, is_sample from models_3d where listing_id = ${listingId}`;
  return row ? { status: row.status, url: row.url, isSample: row.is_sample } : { status: "none", url: null, isSample: false };
}
