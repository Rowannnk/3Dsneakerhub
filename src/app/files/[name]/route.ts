import { readPhoto } from "@/lib/files";

export async function GET(_: Request, { params }: { params: Promise<{ name: string }> }) {
  const photo = await readPhoto((await params).name);
  if (!photo) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(photo.bytes), {
    headers: {
      "Content-Type": photo.type,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
