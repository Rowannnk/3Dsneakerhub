# SneakerX plan

Goal: a public marketplace for used sneakers where a buyer can trust the condition of a pair without seeing it, and see it on their own feet.

Status on 2026-12-16: approved. Phases 0 and 1 are done. The pitch is out of scope for now.

## Features we present

HW3 asks for two. These two carry the product idea.

| HW3 feature | Why the product needs it | Off the shelf | Built by us |
|---|---|---|---|
| LLM with evals: condition check | Sellers miss or skip wear, so buyers can't trust a listing | A vision model, called through fal | The prompt, answer validation, test set and scoring, the "seller disagrees" rule |
| External integration: 3D preview | Four flat photos don't show a buyer the shape of the pair | Tripo multiview-to-3D, called through fal | Guided photos, job tracking, storage, spending limits |

Accounts, database and search already work locally. They are extra.

## Phases

Each phase ends with a check. Don't start the next one until it passes.

### Phase 0. Local marketplace (done)
Accounts, selling, search, sneaker page, sample 3D.

### Phase 1. Is AI 3D good enough? (done: yes)
- One real shoe, four photos, both Tripo versions. Patrick chose **H3.1**: cheaper, and it kept more real detail.
- fal accepts photos as inline data. "Left" is the shoe's own left side, with the toe pointing left in the photo.
- A model takes about 3 minutes. Both models came out facing the same way (toe along +x).
- The raw file is 47 MB. Cutting it to about 90,000 triangles and 2048 px WebP textures gives 2.3 MB with no obvious loss.
- The AI smooths wear away. Condition must always be judged from the photos, never from the 3D model.

### Phase 2. Real 3D in the app (done)
- `fal.ts`, the fake fal container, and the new 3D job states including failure and retry.
- Copy each finished model to our own storage. Reject anything that isn't a GLB.
- Spending limits (see below).
- Check: the whole flow passes against the fake, then once with the real service.

### Phase 3. AI condition check (done)
- The seller adds photos and presses "Check condition". The AI suggests a grade and wear, each tied to a photo. The seller edits and publishes.
- If the AI fails, the seller fills in the form by hand, as now.
- Buyers see which wear the AI found. If the seller rejects a finding, buyers see it marked "seller disagrees".
- It never claims a pair is authentic.
- Check: works against the fake, then once with the real service.

### Phase 4. Evals (skipped)
Patrick doesn't have enough used pairs. So the condition check ships without a measured pass rate, and HW3's "LLM with evals" can't be claimed. The HW3 features are now external integration (3D), accounts, database and search.

### Phase 5. Ready for strangers
- Done: delete a listing, a friendly error page, secure cookies, limits on sign-in attempts, a private demo password, security headers.
- Test on a real iPhone, including HEIC photos.
- Done: tracking points are hidden. Add `?debug` to the try-on address to see them.
- 3 to 5 people try to sell and to buy. Write down what confused them and fix the worst items. Use this for the "what changed after testing" slide, together with Session 11 feedback.
- Check: someone new lists a pair without help.

### Phase 6. Live URL
- Vercel runs the app. Neon holds the database and the files. Steps are in README, "Put it online".
- Done: the app is adapted and tested on a Linux machine with Vercel's free limits (2 GB of memory, 1 processor).
- Optional: a custom domain, which also counts as an HW3 feature.
- Needs Patrick's go-ahead, because it makes the site public and spends fal credit.
- Check: a phone on mobile data can sign up, list a pair, get a condition check and see its 3D model. Data survives a new deploy.

### Phase 7. Live try-on (built, waiting for a test on a real phone)
- "Try on your feet" uses WebAR.rocks.hand (MIT) with its NN_FOOT_31 network. It runs on the phone, and no video is sent anywhere.
- "View in your room" uses the 3D viewer's built-in AR, at real size worked out from the US size.
- Sellers photograph the right shoe. The left foot gets a mirrored copy.
- Every model is turned and scaled to match the library's demo shoe. The numbers are `SHOE` in `foot-tracking.ts`.
- `pnpm phone` serves the app over https on the local Wi-Fi.
- Tested with still photos through a fake camera. It finds feet seen from above with toes pointing away, and is unreliable from other angles.
- Check: the shoe stays on a moving foot well enough that Patrick accepts it. If not, keep only "View in your room".

## Metrics for the pitch

- North Star: pairs sold per week through SneakerX. Today "sold" is marked by the seller.
- Inputs: listings published with a condition check, share of AI findings sellers accept, share of listing views that lead to "Contact seller".
- Hypothesis: we believe that showing a 3D preview will make more buyers contact sellers, as measured by contact clicks per listing view.
- The contact metric needs event tracking, which is not built. Present it as what we would watch, or add Analytics after Phase 6.

## Architecture

```
Browser -> Next.js app -> Postgres      users, listings, wear, AI request log
                       -> file bucket   photos, finished 3D models (RustFS locally, Neon online)
                       -> fal.ts        -> fal (with FAL_KEY)
                                        -> fake fal container (no key)
```

### Choice 1: how to fake fal
- A. An `if (mock)` branch inside each feature. Less to set up, but the real path is never exercised locally.
- **B. A small fake fal server in Docker. Chosen.** The app has one code path and only the address changes. Failures and slow jobs can be tested for free.

### Choice 2: where the condition check runs
- A. After publishing, as a separate report. Then the seller's wear and the AI's wear are two lists that can disagree.
- **B. Before publishing, as suggestions in the sell form. Chosen.** `defects` stays the only list of wear.

### Choice 3: hosting
- **A. Vercel plus Neon. Chosen by Patrick.** No server to look after, and Neon stores files as well as data. Photos and models had to move from disk to a bucket.
- B. Docker Compose on one server. No storage rewrite, but we would look after the server.

### Code shape

```ts
// src/lib/fal.ts: the only file that knows fal's addresses, key and response format
export const isFake: boolean;                  // no FAL_KEY; production refuses to start without one
export function submitJob(endpoint: string, input: unknown): Promise<FalJob>;
export function checkJob(job: FalJob): Promise<
  | { state: "running" }
  | { state: "done"; output: unknown }
  | { state: "failed"; reason: string }>;
export function runNow(endpoint: string, input: unknown): Promise<unknown>;
export type FalJob = { statusUrl: string; responseUrl: string };

// src/lib/model-3d.ts: owns models_3d
export type Model3d =
  | { status: "none" }
  | { status: "processing" }
  | { status: "ready"; url: string; isSample: boolean }
  | { status: "failed"; canRetry: boolean };
export function requestModel(listingId: string, userId: string): Promise<"started" | "limit_reached">;
export function getModel(listingId: string): Promise<Model3d>;

// src/lib/condition.ts: prompt and answer validation, shared by the app and the evals
export type ConditionReport = {
  grade: Condition;
  wear: { view: View; note: string; severity: "minor" | "major" }[];
};
export function checkCondition(photos: Record<View, Buffer>):
  Promise<{ report: ConditionReport; costUsd: number } | { error: "unreadable" | "unavailable" }>;

// src/lib/ai-budget.ts: owns ai_requests. Reserve before every paid call.
export function reserve(userId: string, kind: "3d" | "check"): Promise<string | null>; // null: limit reached
```

### Data changes

```sql
-- every paid call, used for limits, cost per request and the acceptance metric
ai_requests (id, user_id, kind, photos_hash, result jsonb, cost_usd, created_at)
-- models_3d: add 'failed', status_url, response_url, file, attempts
-- defects: add source: 'seller' | 'ai' | 'ai_disputed'
-- listings: add check_id -> ai_requests
```

Rules:
- The server sets `defects.source` by comparing the form with the saved AI result. It doesn't trust the browser's claim.
- A check counts only for the exact photos it saw, matched by `photos_hash`.
- Several viewers may poll one 3D job. Finishing it twice must give the same result.
- A job with no answer after 15 minutes becomes failed.
- Starting limits: 3 models and 10 checks per user per day, plus a total spending cap for the whole site (`AI_BUDGET_USD`, $4 by default).
- Database changes are numbered files. So `pnpm db:up` also runs `scripts/setup.mjs`, which applies each new `db/*.sql` file once.

## fal facts (checked 2026-12-16)
- `tripo3d/h3.1/multiview-to-3d`: $0.30 with standard textures.
- `tripo3d/h3.5/multiview-to-3d`: $0.40 with standard textures.
- Both take 2 to 4 photos, ordered front, left, back, right. Output may be GLB or FBX.
- `openrouter/router/vision`: many vision models, billed by tokens. Returns plain text plus `usage.cost`.
- `fal-ai/any-llm/vision` is deprecated. Don't use it.
