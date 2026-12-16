import { after } from "next/server";
import { z } from "zod";
import { currentUser } from "@/lib/auth";
import { brandName } from "@/lib/brands";
import { CONDITION_KEYS, VIEWS } from "@/lib/catalog";
import { saveCutout } from "@/lib/cutout";
import { sql } from "@/lib/db";
import { findReport } from "@/lib/condition";
import { readPhotos, savePhoto } from "@/lib/files";
import { deleteFiles } from "@/lib/storage";

const listingSchema = z.object({
  brand: z.string().trim().min(1, "Enter the brand.").max(40).transform(brandName),
  model: z.string().trim().min(1, "Enter the model.").max(80),
  size_us: z.coerce.number("Enter a US size.").min(1, "Enter a US size.").max(20, "Enter a US size up to 20.").multipleOf(0.5, "Use whole or half sizes."),
  price_thb: z.coerce.number("Enter a price.").int("Use a whole number for the price.").min(10, "The lowest price is ฿10.").max(900_000, "The highest price is ฿900,000."),
  condition: z.enum(CONDITION_KEYS, "Choose a condition."),
  description: z.string().trim().max(1000),
  // Positions of AI findings the seller says are wrong.
  disputed: z.array(z.number().int().min(0)).max(12),
  defects: z.array(z.object({ view: z.enum(VIEWS), note: z.string().trim().min(1).max(200) })).max(12),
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

  const saved: { view: string; file: string }[] = [];
  try {
    for (const view of VIEWS) saved.push({ view, file: await savePhoto(read.photos[view]) });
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
