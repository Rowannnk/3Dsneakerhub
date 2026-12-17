import { after } from "next/server";
import { z } from "zod";
import { currentUser } from "@/lib/auth";
import { brandName } from "@/lib/brands";
import { CONDITION_KEYS, VIEWS } from "@/lib/catalog";
import { saveCutout } from "@/lib/cutout";
import { sql } from "@/lib/db";
import { findReport } from "@/lib/condition";
import { editSchema } from "@/lib/listing-input";
import { readPhotos, savePhoto } from "@/lib/files";
import { deleteFiles } from "@/lib/storage";

const listingSchema = editSchema.extend({
  brand: z.string().trim().min(1, "Enter the brand.").max(40).transform(brandName),
  model: z.string().trim().min(1, "Enter the model.").max(80),
  condition: z.enum(CONDITION_KEYS, "Choose a condition."),
  // Positions of AI findings the seller says are wrong.
  disputed: z.array(z.number().int().min(0)).max(12),
});

const fail = (error: string, status = 400) => Response.json({ error }, { status });

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return fail("Sign in to sell a pair.", 401);

  const form = await request.formData();
  let lists: { defects: unknown; disputed: unknown };
  try {
    lists = { defects: JSON.parse(String(form.get("defects") ?? "[]")), disputed: JSON.parse(String(form.get("disputed") ?? "[]")) };
  } catch {
    return fail("The wear list couldn't be read.");
  }
  const parsed = listingSchema.safeParse({ ...Object.fromEntries(form), ...lists });
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const { defects, disputed, ...listing } = parsed.data;
  const read = await readPhotos(form);
  if (!read.ok) return fail(read.error);

  // What the AI found comes from our own record, so a seller can dispute it but not hide it.
  const report = await findReport(user.id, read.photos);
  const checked = report && !report.problem ? report : null;
  const wear = [
    ...(checked?.wear ?? []).map((w, i) => ({ ...w, source: disputed.includes(i) ? "ai_disputed" : "ai" })),
    ...defects.map((d) => ({ ...d, source: "seller" })),
  ];

  // Waits for all four, so a failure can delete every photo that was saved.
  const uploads = await Promise.allSettled(VIEWS.map(async (view) => ({ view, file: await savePhoto(read.photos[view]) })));
  const saved = uploads.flatMap((u) => (u.status === "fulfilled" ? [u.value] : []));
  try {
    const failed = uploads.find((u) => u.status === "rejected");
    if (failed) throw failed.reason;
    const id = await sql.begin(async (tx) => {
      const [row] = await tx<{ id: string }[]>`
        insert into listings ${tx({ ...listing, seller_id: user.id, ai_condition: checked?.grade ?? null })} returning id`;
      await tx`insert into photos ${tx(saved.map((p) => ({ ...p, listing_id: row.id })))}`;
      if (wear.length) await tx`insert into defects ${tx(wear.map((d) => ({ ...d, listing_id: row.id })))}`;
      return row.id;
    });
    after(() => saveCutout(sql, id));
    return Response.json({ id }, { status: 201 });
  } catch (error) {
    await deleteFiles(saved.map((p) => p.file));
    throw error;
  }
}
