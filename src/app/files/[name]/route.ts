import { readSized, readStored } from "@/lib/files";

export async function GET(_: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const stored = (await readStored(name)) ?? (await readSized(name));
  if (!stored) return new Response("Not found", { status: 404 });
  return new Response(stored.file.body, {
    headers: {
      "Content-Type": stored.type,
      "Cache-Control": "public, max-age=31536000, s-maxage=86400, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
