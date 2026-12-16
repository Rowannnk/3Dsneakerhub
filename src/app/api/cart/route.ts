import { currentUser } from "@/lib/auth";
import { MAX_PAIRS } from "@/lib/catalog";
import { cartPairs } from "@/lib/listings";

/** Today's price and state of the pairs in a browser's cart. */
export async function GET(request: Request) {
  const ids = new URL(request.url).searchParams.getAll("id").slice(0, MAX_PAIRS);
  return Response.json(await cartPairs(ids, (await currentUser())?.id), { headers: { "Cache-Control": "no-store" } });
}
