import test from "node:test";
import assert from "node:assert/strict";
import worker from "./worker.js";

function apiBinding(handler) {
  return { fetch: (input, init) => handler(input instanceof Request ? input : new Request(input, init)) };
}

test("serves the Arabic lab shell with a restrictive same-origin CSP", async () => {
  const response = await worker.fetch(new Request("https://lab.test/"), {});
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type"), /text\/html/);
  assert.match(response.headers.get("content-security-policy"), /connect-src 'self'/);
  assert.match(await response.text(), /QUBIRA AI/);
});

test("rejects empty chat messages before calling the API service binding", async () => {
  let called = false;
  const API = apiBinding(async () => { called = true; throw new Error("should not be called"); });
  const response = await worker.fetch(new Request("https://lab.test/api/chat", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message: "  " })
  }), { API });
  assert.equal(response.status, 400);
  assert.equal(called, false);
});

test("routes chat through the Cloudflare service binding with a fixed lab page path", async () => {
  let forwarded;
  const API = apiBinding(async request => {
    forwarded = { url: request.url, body: await request.json() };
    return Response.json({ answer: "اختبار ناجح" });
  });
  const response = await worker.fetch(new Request("https://lab.test/api/chat", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ message: "مرحبا", images: [], file_text: "", web_results: [], page_path: "/admin", ignored: "x" })
  }), { API });
  assert.equal(response.status, 200);
  assert.equal(forwarded.url, "https://qubera-ai-lab/api/chat");
  assert.deepEqual(forwarded.body, { message: "مرحبا", images: [], file_text: "", web_results: [], page_path: "/lab" });
  assert.deepEqual(await response.json(), { answer: "اختبار ناجح" });
});

test("routes health checks through the service binding without caching", async () => {
  const API = apiBinding(async request => {
    assert.equal(request.url, "https://qubera-ai-lab/health");
    return Response.json({ status: "ok", model: "test-model", knowledge_records: 15 });
  });
  const response = await worker.fetch(new Request("https://lab.test/api/health"), { API });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal((await response.json()).knowledge_records, 15);
});

test("wraps a Cloudflare 1042 plaintext response as structured JSON instead of leaking a parse failure", async () => {
  const API = apiBinding(async () => new Response("error code: 1042\n", { status: 404, headers: { "content-type": "text/plain" } }));
  const response = await worker.fetch(new Request("https://lab.test/api/chat", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message: "اختبار" })
  }), { API });
  assert.equal(response.status, 502);
  const data = await response.json();
  assert.match(data.error, /غير JSON/);
  assert.equal(data.upstream_status, 404);
  assert.match(data.hint, /Service Binding/);
});

test("returns a clear error if the service binding is missing", async () => {
  const response = await worker.fetch(new Request("https://lab.test/api/health"), {});
  assert.equal(response.status, 503);
  assert.match((await response.json()).error, /غير مربوطة/);
});
