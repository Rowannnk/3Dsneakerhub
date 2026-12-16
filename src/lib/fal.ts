import "server-only";

// Real fal costs money, so having a key isn't enough: it must also be switched on.
export const isLive = process.env.FAL_LIVE === "1";
const FAKE = process.env.FAL_FAKE_URL ?? "http://127.0.0.1:5436";
const QUEUE = isLive ? "https://queue.fal.run" : FAKE;
const DIRECT = isLive ? "https://fal.run" : FAKE;

export type FalJob = { statusUrl: string; responseUrl: string };
export type JobState = { state: "running" } | { state: "done"; output: unknown } | { state: "failed"; reason: string };

/** fal answered and said no, so nothing was started. */
export class FalRefused extends Error {
  constructor(readonly status: number, detail: string) {
    super(`fal ${status}: ${detail.slice(0, 300)}`);
  }
  /** Account and rate problems can clear up. Other refusals are about this request. */
  get isTemporary() {
    return this.status >= 500 || [401, 403, 408, 429].includes(this.status);
  }
}

async function call(url: string, input?: unknown) {
  const response = await fetch(url, {
    method: input ? "POST" : "GET",
    headers: { "Content-Type": "application/json", ...(isLive && { Authorization: `Key ${process.env.FAL_KEY}` }) },
    body: input ? JSON.stringify(input) : undefined,
    signal: AbortSignal.timeout(120_000),
    cache: "no-store",
  });
  if (!response.ok) throw new FalRefused(response.status, await response.text());
  return response.json();
}

export async function submitJob(endpoint: string, input: unknown): Promise<FalJob> {
  const job = await call(`${QUEUE}/${endpoint}`, input);
  return { statusUrl: job.status_url, responseUrl: job.response_url };
}

/** For quick models: waits for the answer instead of queueing a job. */
export const runNow = (endpoint: string, input: unknown): Promise<unknown> => call(`${DIRECT}/${endpoint}`, input);

/** Throws when fal can't be reached or has a temporary problem. The job may still be fine. */
export async function checkJob(job: FalJob): Promise<JobState> {
  try {
    const { status } = await call(job.statusUrl);
    if (status !== "COMPLETED") return { state: "running" };
    return { state: "done", output: await call(job.responseUrl) };
  } catch (error) {
    if (error instanceof FalRefused && !error.isTemporary) return { state: "failed", reason: error.message };
    throw error;
  }
}
