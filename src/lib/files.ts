import "server-only";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { VIEWS, type View } from "./catalog";
import { parseSized } from "./photo-sizes";
import { shrinkModel } from "./shrink";
import { getFile, putFile } from "./storage";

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

export type Photo = { bytes: Buffer; type: string; extension: string };

export async function readPhoto(file: FormDataEntryValue | null): Promise<Photo | null> {
  if (!(file instanceof File) || file.size > MAX_BYTES) return null;
  const bytes = Buffer.from(await file.arrayBuffer());
  const extension = detectPhoto(bytes);
  return extension && { bytes, extension, type: TYPES[extension] };
}

/** Reads the four photos of a sell form, or says which one is missing or unusable. */
export async function readPhotos(form: FormData): Promise<{ ok: true; photos: Record<View, Photo> } | { ok: false; error: string }> {
  const photos: Partial<Record<View, Photo>> = {};
  for (const view of VIEWS) {
    const photo = await readPhoto(form.get(`photo_${view}`));
    if (!photo) return { ok: false, error: `Add a JPG, PNG or WebP under 10 MB for the ${view} photo.` };
    photos[view] = photo;
  }
  return { ok: true, photos: photos as Record<View, Photo> };
}

export async function savePhoto({ bytes, extension, type }: Photo): Promise<string> {
  const name = `${randomUUID()}.${extension}`;
  await putFile(name, bytes, type);
  return name;
}

export async function saveModel(bytes: Buffer): Promise<string | null> {
  if (bytes.subarray(0, 4).toString("latin1") !== "glTF") return null;
  const name = `${randomUUID()}.glb`;
  await putFile(name, await shrinkModel(bytes), TYPES.glb);
  return name;
}

export async function readStored(name: string) {
  const extension = NAME.exec(name)?.[1] as keyof typeof TYPES | undefined;
  const file = extension && (await getFile(name));
  return file ? { file, type: TYPES[extension] } : null;
}

/** A smaller copy of a photo, made and stored on first use. Null when the name isn't a copy of a stored photo. */
export async function readSized(name: string) {
  const copy = parseSized(name);
  if (!copy || !NAME.test(copy.file) || copy.file.endsWith(".glb")) return null;
  const stored = await getFile(name);
  if (stored) return { file: stored, type: TYPES.webp };
  const photo = await getFile(copy.file);
  if (!photo) return null;
  const bytes = await sharp(Buffer.from(await photo.arrayBuffer())).rotate().resize({ width: copy.width, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
  await putFile(name, bytes, TYPES.webp);
  return { file: new Response(new Uint8Array(bytes)), type: TYPES.webp };
}
