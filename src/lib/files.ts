import "server-only";
import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";

const DIR = path.join(process.cwd(), "data", "uploads");
const MAX_BYTES = 10 * 1024 * 1024;
const TYPES = { jpg: "image/jpeg", png: "image/png", webp: "image/webp", glb: "model/gltf-binary" } as const;
const NAME = /^[0-9a-f-]{36}\.(jpg|png|webp|glb)$/;

// Trust the file's own bytes, not the type the browser claims.
function detectPhoto(bytes: Buffer): "jpg" | "png" | "webp" | null {
  if (bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return "jpg";
  if (bytes.subarray(1, 4).toString("latin1") === "PNG") return "png";
  if (bytes.subarray(0, 4).toString("latin1") === "RIFF" && bytes.subarray(8, 12).toString("latin1") === "WEBP") return "webp";
  return null;
}

export async function savePhoto(file: File): Promise<string | null> {
  if (file.size > MAX_BYTES) return null;
  const bytes = Buffer.from(await file.arrayBuffer());
  const type = detectPhoto(bytes);
  if (!type) return null;
  const name = `${randomUUID()}.${type}`;
  await mkdir(DIR, { recursive: true });
  await writeFile(path.join(DIR, name), bytes);
  return name;
}

/** Models arrive at about 50 MB. This brings them down to a size phones can load. */
export async function saveModel(bytes: Buffer): Promise<string | null> {
  if (bytes.subarray(0, 4).toString("latin1") !== "glTF") return null;
  await mkdir(DIR, { recursive: true });
  const work = await mkdtemp(path.join(DIR, "model-"));
  try {
    const raw = path.join(work, "raw.glb");
    const small = path.join(work, "small.glb");
    await writeFile(raw, bytes);
    // A separate process, so shrinking doesn't freeze the site for everyone else.
    await promisify(execFile)(path.join(process.cwd(), "node_modules", ".bin", "gltf-transform"), [
      "optimize", raw, small, "--compress", "quantize", "--texture-compress", "webp", "--texture-size", "2048",
      "--simplify-ratio", "0.06", "--simplify-error", "0.001",
    ], { timeout: 180_000 });
    const name = `${randomUUID()}.glb`;
    await rename(small, path.join(DIR, name));
    return name;
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}

export const deleteFiles = (names: string[]) =>
  Promise.all(names.map((name) => rm(path.join(DIR, name), { force: true })));

export async function readStored(name: string) {
  const match = NAME.exec(name);
  if (!match) return null;
  try {
    return { bytes: await readFile(path.join(DIR, name)), type: TYPES[match[1] as keyof typeof TYPES] };
  } catch {
    return null;
  }
}
