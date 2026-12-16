import { z } from "zod";
import { refreshModel } from "@/lib/model-3d";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json(await refreshModel(id));
}
