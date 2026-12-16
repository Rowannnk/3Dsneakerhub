import { z } from "zod";
import { currentUser } from "@/lib/auth";
import { CONDITION_KEYS, VIEWS } from "@/lib/catalog";
import { sql } from "@/lib/db";
import { deletePhotos, savePhoto } from "@/lib/files";

const listingSchema = z.object({
  brand: z.string().trim().min(1, "Enter the brand.").max(40),
  model: z.string().trim().min(1, "Enter the model.").max(80),
  size_us: z.coerce.number("Enter a US size.").min(1, "Enter a US size.").max(20, "Enter a US size up to 20.").multipleOf(0.5, "Use whole or half sizes."),
  price_thb: z.coerce.number("Enter a price.").int("Use a whole number for the price.").min(1, "Enter a price.").max(10_000_000),
  condition: z.enum(CONDITION_KEYS, "Choose a condition."),
  description: z.string().trim().max(1000),
  defects: z.array(z.object({ view: z.enum(VIEWS), note: z.string().trim().min(1).max(200) })).max(12),
});

const fail = (error: string, status = 400) => Response.json({ error }, { status });

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return fail("Sign in to sell a pair.", 401);

  const form = await request.formData();
  let defects: unknown;
  try {
    defects = JSON.parse(String(form.get("defects") ?? "[]"));
  } catch {
    return fail("The wear list couldn't be read.");
  }
  const parsed = listingSchema.safeParse({ ...Object.fromEntries(form), defects });
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const { defects: wear, ...listing } = parsed.data;

  const saved: { view: string; file: string }[] = [];
  try {
    for (const view of VIEWS) {
      const photo = form.get(`photo_${view}`);
      const file = photo instanceof File ? await savePhoto(photo) : null;
      if (!file) {
        await deletePhotos(saved.map((p) => p.file));
        return fail(`Add a JPG, PNG or WebP under 10 MB for the ${view} photo.`);
      }
      saved.push({ view, file });
    }
    const id = await sql.begin(async (tx) => {
      const [row] = await tx<{ id: string }[]>`
        insert into listings ${tx({ ...listing, seller_id: user.id })} returning id`;
      await tx`insert into photos ${tx(saved.map((p) => ({ ...p, listing_id: row.id })))}`;
      if (wear.length) await tx`insert into defects ${tx(wear.map((d) => ({ ...d, listing_id: row.id })))}`;
      return row.id;
    });
    return Response.json({ id }, { status: 201 });
  } catch (error) {
    await deletePhotos(saved.map((p) => p.file));
    throw error;
  }
}
