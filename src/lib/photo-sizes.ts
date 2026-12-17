// Photos are stored once at full size. A smaller copy is made the first time someone asks for it.
export const PHOTO_WIDTHS = [320, 640, 1200] as const;

/** The name of a smaller copy of a photo. */
export const sizedPhoto = (file: string, width: number) => `${file}.${width}.webp`;

const COPY = new RegExp(`^(.+)\\.(${PHOTO_WIDTHS.join("|")})\\.webp$`);

/** Which photo a copy is made from, and how wide it is. Null for anything that isn't a copy. */
export function parseSized(name: string) {
  const [, file, width] = COPY.exec(name) ?? [];
  return file ? { file, width: Number(width) } : null;
}

/** Tells next/image where to find each size. */
export default function photoLoader({ src, width }: { src: string; width: number }) {
  return src.startsWith("/files/") ? sizedPhoto(src, width) : src;
}
