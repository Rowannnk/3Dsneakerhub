import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

const DIR = path.join(process.cwd(), "data", "uploads");
const MAX_BYTES = 10 * 1024 * 1024;
const TYPES = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" } as const;
const NAME = /^[0-9a-f-]{36}\.(jpg|png|webp)$/;

// Trust the file's own bytes, not the type the browser claims.
function detectType(bytes: Buffer): keyof typeof TYPES | null {
  if (bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return "jpg";
  if (bytes.subarray(1, 4).toString("latin1") === "PNG") return "png";
  if (bytes.subarray(0, 4).toString("latin1") === "RIFF" && bytes.subarray(8, 12).toString("latin1") === "WEBP") return "webp";
  return null;
}

export async function savePhoto(file: File): Promise<string | null> {
  if (file.size > MAX_BYTES) return null;
  const bytes = Buffer.from(await file.arrayBuffer());
  const type = detectType(bytes);
  if (!type) return null;
  const name = `${randomUUID()}.${type}`;
  await mkdir(DIR, { recursive: true });
  await writeFile(path.join(DIR, name), bytes);
  return name;
}

export const deletePhotos = (names: string[]) =>
  Promise.all(names.map((name) => rm(path.join(DIR, name), { force: true })));

export async function readPhoto(name: string) {
  const match = NAME.exec(name);
  if (!match) return null;
  try {
    return { bytes: await readFile(path.join(DIR, name)), type: TYPES[match[1] as keyof typeof TYPES] };
  } catch {
    return null;
  }
}
