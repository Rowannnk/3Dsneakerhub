// Serves the built app over https on your own Wi-Fi, because phones only allow the camera on secure pages.
// Nothing is put on the internet. The phone shows a warning because the certificate is homemade.
import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import http from "node:http";
import https from "node:https";
import { networkInterfaces } from "node:os";

const APP_PORT = 3200;
const PORT = 3443;
const address = Object.values(networkInterfaces()).flat().find((n) => n.family === "IPv4" && !n.internal)?.address;
if (!address) throw new Error("Connect to Wi-Fi first.");

mkdirSync("data/cert", { recursive: true });
execFileSync("openssl", [
  "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "30", "-subj", "/CN=SneakerX on this Wi-Fi",
  "-addext", `subjectAltName=IP:${address}`, "-keyout", "data/cert/key.pem", "-out", "data/cert/cert.pem",
], { stdio: "ignore" });

const app = spawn("node_modules/.bin/next", ["start", "-H", "127.0.0.1", "-p", String(APP_PORT)], { stdio: "inherit" });
process.on("exit", () => app.kill());
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => process.exit());
app.on("exit", () => process.exit(1));

const self = `https://${address}:${PORT}`;
https.createServer({ key: readFileSync("data/cert/key.pem"), cert: readFileSync("data/cert/cert.pem") }, (request, response) => {
  const headers = { ...request.headers, host: `localhost:${APP_PORT}` };
  if (headers.origin === self) headers.origin = `http://localhost:${APP_PORT}`;
  const upstream = http.request({ host: "127.0.0.1", port: APP_PORT, path: request.url, method: request.method, headers }, (reply) => {
    response.writeHead(reply.statusCode, reply.headers);
    reply.pipe(response);
  });
  upstream.on("error", () => (response.headersSent ? response.destroy() : response.writeHead(502).end("SneakerX is still starting. Reload in a moment.")));
  request.pipe(upstream);
}).listen(PORT, () => console.log(`\nOn a phone on the same Wi-Fi, open ${self}\n`));
