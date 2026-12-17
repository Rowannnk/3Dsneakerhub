// Files in S3-style storage: RustFS in Docker locally, Neon online. Scripts import this file too.
import { createHash } from "node:crypto";
import { AwsClient } from "aws4fetch";
import { storage } from "./config.ts";
import { PHOTO_WIDTHS, sizedPhoto } from "./photo-sizes.ts";

const BUCKET = `${storage.endpoint.replace(/\/$/, "")}/sneakerx`;
const client = new AwsClient({ ...storage, service: "s3" });

async function send(method: string, url: string, body?: Buffer, type?: string) {
  const { headers } = await client.sign(url, {
    method,
    headers: {
      "X-Amz-Content-Sha256": createHash("sha256").update(body ?? "").digest("hex"),
      ...(type && { "Content-Type": type }),
    },
  });
  // Sent with plain fetch: Next streams a Request's body without its length, and storage refuses that.
  const response = await fetch(url, { method, headers, body: body && new Uint8Array(body), cache: "no-store", signal: AbortSignal.timeout(60_000) });
  if (!response.ok && response.status !== 404) throw new Error(`Storage ${method} ${response.status}: ${(await response.text()).slice(0, 300)}`);
  return response;
}

export async function putFile(name: string, bytes: Buffer, type: string) {
  const response = await send("PUT", `${BUCKET}/${name}`, bytes, type);
  if (!response.ok) throw new Error("The storage bucket doesn't exist. Run scripts/setup.mjs.");
}

/** Null when there is no such file. */
export async function getFile(name: string) {
  const response = await send("GET", `${BUCKET}/${name}`);
  if (response.ok) return response;
  await response.body?.cancel();
  return null;
}

/** A photo's smaller copies go with it. Deleting a file that isn't there is fine. */
export const deleteFiles = (names: string[]) =>
  Promise.all(names.flatMap((name) => [name, ...(name.endsWith(".glb") ? [] : PHOTO_WIDTHS.map((width) => sizedPhoto(name, width)))])
    .map((name) => send("DELETE", `${BUCKET}/${name}`)));

/** Safe to repeat. The bucket is private: only the app can read it. */
export async function createBucket() {
  if (!(await send("HEAD", BUCKET)).ok) await send("PUT", BUCKET);
}
