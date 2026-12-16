// A free local stand-in for the few parts of Stripe the app uses, with its own payment page.
// POST /test/expire/<session> ends a payment page early. POST /mode/refund-fails makes new refunds fail, and /mode/ok resets it.
import { randomUUID } from "node:crypto";
import http from "node:http";

const sessions = new Map();
const refunds = new Map();
const replies = new Map();
let mode = "ok";

const state = (s) => {
  if (s.status === "open" && s.expires_at * 1000 < Date.now()) s.status = "expired";
  return s;
};

http.createServer(async (request, response) => {
  const origin = `http://${request.headers.host}`;
  const json = (status, body) => response.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(body));
  const refuse = (message) => json(400, { error: { type: "invalid_request_error", message } });
  const go = (url) => response.writeHead(303, { Location: url }).end();
  let text = "";
  for await (const chunk of request) text += chunk;
  const body = new URLSearchParams(text);
  const path = new URL(request.url, origin).pathname;
  const [, first, second, third, last] = path.split("/");

  if (first === "mode") return json(200, { mode: (mode = second) });
  if (first === "test") {
    sessions.get(third).status = "expired";
    return json(200, {});
  }
  if (first === "pay") {
    const session = sessions.get(second);
    if (!session || state(session).status !== "open") return response.writeHead(410).end("This payment page has closed.");
    if (request.method === "GET") {
      const declined = request.url.includes("declined") ? "<p role=alert>Your card was declined.</p>" : "";
      return response.writeHead(200, { "Content-Type": "text/html" }).end(`<title>Fake Stripe</title><h1>Fake payment page</h1><p>Total: ฿${session.amount_total / 100}</p>${declined}
        <form method=post><button name=card value=good>Pay</button> <button name=card value=bad>Pay with a declined card</button></form><a href="${session.cancel_url}">Back</a>`);
    }
    if (body.get("card") === "bad") return go(`/pay/${second}?declined`);
    Object.assign(session, { status: "complete", payment_status: "paid", payment_intent: `pi_${randomUUID()}` });
    return go(session.success_url);
  }

  // Stripe answers a repeated request with the first answer.
  const repeat = request.headers["idempotency-key"];
  if (repeat && replies.has(repeat)) return json(200, replies.get(repeat));
  const answer = (value) => {
    if (repeat) replies.set(repeat, structuredClone(value));
    return json(200, value);
  };

  if (second === "checkout") {
    if (last === undefined && request.method === "POST") {
      const id = `cs_test_${randomUUID()}`;
      let amount_total = 0;
      for (const [key, value] of body) if (key.endsWith("[unit_amount]")) amount_total += Number(value);
      const session = { id, object: "checkout.session", status: "open", payment_status: "unpaid", payment_intent: null, amount_total, url: `${origin}/pay/${id}`,
        expires_at: Number(body.get("expires_at")), success_url: body.get("success_url"), cancel_url: body.get("cancel_url") };
      if (session.expires_at * 1000 < Date.now() + 30 * 60_000) return refuse("expires_at must be at least 30 minutes away");
      sessions.set(id, session);
      return answer(session);
    }
    const session = sessions.get(last);
    if (!session) return json(404, { error: { type: "invalid_request_error", message: "No such session" } });
    if (path.endsWith("/expire")) {
      if (state(session).status !== "open") return refuse("Only open sessions can be expired");
      session.status = "expired";
    }
    return json(200, state(session));
  }
  if (second === "refunds") {
    if (third) return json(200, refunds.get(third));
    const payment_intent = body.get("payment_intent");
    const amount = Number(body.get("amount"));
    const paid = [...sessions.values()].find((s) => s.payment_intent === payment_intent);
    const before = [...refunds.values()].filter((r) => r.payment_intent === payment_intent && r.status !== "failed").reduce((sum, r) => sum + r.amount, 0);
    if (!paid || before + amount > paid.amount_total) return refuse("Refund is larger than what is left of the payment");
    const refund = { id: `re_${randomUUID()}`, object: "refund", status: mode === "refund-fails" ? "failed" : "succeeded", amount, payment_intent };
    refunds.set(refund.id, refund);
    return answer(refund);
  }
  json(404, { error: { type: "invalid_request_error", message: "The fake doesn't know this address" } });
}).listen(5438, "0.0.0.0");
