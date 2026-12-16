// Cuts the shoe out of its background for the cards. Runs in the app, so it costs nothing. Scripts import this file too.
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { InferenceSession, Tensor } from "onnxruntime-node";
import type { Sql } from "postgres";
import sharp from "sharp";
import { deleteFiles, getFile, putFile } from "./storage.ts";

const SIZE = 320;
const MEAN = [0.485, 0.456, 0.406];
const SPREAD = [0.229, 0.224, 0.225];
// Scores between these fade from background to shoe. Set low, because white soles on light floors score low.
const BACKGROUND = 0.08;
const SHOE = 0.35;

// onnxruntime-node stays at 1.23.2: later versions report usage to Microsoft.
let session: Promise<InferenceSession> | undefined;

/** Null when no clear shoe stands out. */
export async function cutOut(photo: Buffer): Promise<Buffer | null> {
  session ??= InferenceSession.create(join(process.cwd(), "models/shoe-cutout.onnx"));
  const model = await session;
  const { data: pixels, info } = await sharp(photo).rotate().resize(1000, 1000, { fit: "inside" }).toColourspace("srgb").removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const small = await sharp(pixels, { raw: info }).resize(SIZE, SIZE, { fit: "fill" }).raw().toBuffer();

  const brightest = small.reduce((a, b) => Math.max(a, b), 1);
  const input = new Float32Array(3 * SIZE * SIZE);
  for (let i = 0; i < small.length; i++) input[(i % 3) * SIZE * SIZE + Math.floor(i / 3)] = (small[i] / brightest - MEAN[i % 3]) / SPREAD[i % 3];
  const output = await model.run({ [model.inputNames[0]]: new Tensor("float32", input, [1, 3, SIZE, SIZE]) });
  const scores = (output[model.outputNames[0]].data as Float32Array).subarray(0, SIZE * SIZE);

  const low = scores.reduce((a, b) => Math.min(a, b));
  const range = scores.reduce((a, b) => Math.max(a, b)) - low || 1;
  const mask = Buffer.from(scores.map((s) => 255 * Math.min(1, Math.max(0, ((s - low) / range - BACKGROUND) / (SHOE - BACKGROUND)))));
  const covered = mask.reduce((a, b) => a + b) / 255 / mask.length;
  if (covered < 0.05 || covered > 0.8) return null;

  const { width, height } = info;
  const alpha = await sharp(mask, { raw: { width: SIZE, height: SIZE, channels: 1 } }).resize(width, height, { fit: "fill" }).extractChannel(0).raw().toBuffer();
  const cut = await sharp(pixels, { raw: info }).joinChannel(alpha, { raw: { width, height, channels: 1 } }).png().toBuffer();
  return sharp(cut).trim().resize(800, 800, { fit: "inside" }).webp({ quality: 85 }).toBuffer();
}

/** The listing works without a cut-out, so a failure is only logged. */
export async function saveCutout(sql: Sql, listingId: string) {
  try {
    const [photo] = await sql<{ file: string }[]>`select file from photos where listing_id = ${listingId} and view = 'right'`;
    const stored = photo && (await getFile(photo.file));
    const bytes = stored && (await cutOut(Buffer.from(await stored.arrayBuffer())));
    if (!bytes) return;
    const name = `${randomUUID()}.webp`;
    await putFile(name, bytes, "image/webp");
    const [saved] = await sql`update listings set cutout = ${name} where id = ${listingId} and cutout is null returning 1`;
    if (!saved) await deleteFiles([name]);
  } catch (error) {
    console.error(`No cut-out for ${listingId}`, error);
  }
}
