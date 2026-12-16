// A free local stand-in for fal's job queue. Every job returns the sample shoe.
// POST /mode/fail or /mode/stuck changes how new jobs end. POST /mode/ok resets it.
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import http from "node:http";

const JOB_MS = 5000;
const jobs = new Map();
let mode = "ok";

http.createServer(async (request, response) => {
  const origin = `http://${request.headers.host}`;
  const send = (status, body) => response.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(body));
  const { pathname } = new URL(request.url, origin);
  const job = pathname.match(/\/requests\/([^/]+)(\/status)?$/);

  if (pathname === "/shoe.glb") return response.end(await readFile("/app/shoe.glb"));
  if (request.method === "POST") {
    let body = "";
    for await (const chunk of request) body += chunk;
    if (pathname.startsWith("/mode/")) return send(200, { mode: (mode = pathname.slice(6)) });
    if (JSON.parse(body).image_urls?.length !== 4) return send(422, { detail: "Expected 4 images" });
    const id = randomUUID();
    jobs.set(id, { mode, done: Date.now() + JOB_MS });
    const url = `${origin}${pathname}/requests/${id}`;
    return send(200, { request_id: id, status_url: `${url}/status`, response_url: url });
  }
  const found = job && jobs.get(job[1]);
  if (!found) return send(404, { detail: "Not found" });
  const finished = found.mode !== "stuck" && Date.now() > found.done;
  if (job[2]) return send(200, { status: finished ? "COMPLETED" : "IN_PROGRESS" });
  if (!finished) return send(400, { detail: "Still in progress" });
  if (found.mode === "fail") return send(422, { detail: "The fake service was told to fail" });
  send(200, { model_mesh: { url: `${origin}/shoe.glb` }, model_urls: { glb: { url: `${origin}/shoe.glb` } } });
}).listen(5436);
