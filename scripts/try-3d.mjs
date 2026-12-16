// Sends one shoe to a real photos-to-3D model. Each new run costs fal credit.
// node --env-file=.env.local scripts/try-3d.mjs <h3.1|h3.5> <folder with front/left/back/right.jpg>
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const [version, dir] = process.argv.slice(2);
if (!["h3.1", "h3.5"].includes(version) || !dir) throw new Error("Usage: try-3d.mjs <h3.1|h3.5> <folder>");
const headers = { Authorization: `Key ${process.env.FAL_KEY}`, "Content-Type": "application/json" };
const jobFile = path.join(dir, `${version}.json`);

async function call(url, options) {
  const response = await fetch(url, { headers, ...options });
  const text = await response.text();
  if (!response.ok) throw new Error(`${response.status}: ${text.slice(0, 500)}`);
  return JSON.parse(text);
}

// Reuse a saved job, so running this again never pays twice.
let job = await readFile(jobFile, "utf8").then(JSON.parse).catch(() => null);
if (!job) {
  const image_urls = await Promise.all(["front", "left", "back", "right"].map(async (view) =>
    `data:image/jpeg;base64,${(await readFile(path.join(dir, `${view}.jpg`))).toString("base64")}`));
  job = await call(`https://queue.fal.run/tripo3d/${version}/multiview-to-3d`, { method: "POST", body: JSON.stringify({ image_urls }) });
  job.started = Date.now();
  await writeFile(jobFile, JSON.stringify(job, null, 2));
}
let status;
while ((status = await call(job.status_url)).status !== "COMPLETED") await new Promise((done) => setTimeout(done, 3000));
console.log(`Waited ${Math.round((Date.now() - job.started) / 1000)} s`, JSON.stringify(status.metrics ?? {}), status.error ?? "");
const result = await call(job.response_url);
console.log(JSON.stringify(result, null, 1));
const url = result.model_urls.glb?.url ?? result.model_urls.pbr_model?.url ?? result.model_mesh.url;
const bytes = Buffer.from(await (await fetch(url)).arrayBuffer());
console.log("GLB:", bytes.subarray(0, 4).toString("latin1") === "glTF", `${(bytes.length / 1e6).toFixed(1)} MB`);
await writeFile(path.join(dir, `${version}.glb`), bytes);
