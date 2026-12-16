import { currentUser } from "@/lib/auth";
import { checkCondition } from "@/lib/condition";
import { readPhotos } from "@/lib/files";

const REASONS = {
  user_limit: "You've reached today's limit for condition checks. You can still fill in the condition yourself.",
  site_limit: "Condition checks are paused for now. You can still fill in the condition yourself.",
  unavailable: "The check didn't work this time. Try again, or fill in the condition yourself.",
};

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Sign in to sell a pair." }, { status: 401 });
  const photos = await readPhotos(await request.formData());
  if (!photos.ok) return Response.json({ error: photos.error }, { status: 400 });
  const result = await checkCondition(user.id, photos.photos);
  if (!result.ok) return Response.json({ error: REASONS[result.reason] }, { status: result.reason === "unavailable" ? 502 : 429 });
  return Response.json(result.report);
}
