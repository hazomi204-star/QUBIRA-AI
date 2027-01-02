import test from "node:test";
import assert from "node:assert/strict";
import worker from "./worker.js";

test("serves the Arabic lab shell with a restrictive same-origin CSP", async () => {
  const response = await worker.fetch(new Request("https://lab.test/"));
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type"), /text\/html/);
  assert.match(response.headers.get("content-security-policy"), /connect-src 'self'/);
  assert.match(await response.text(), /QUBIRA AI/);
});

test("rejects empty chat messages before calling the model API", async () => {
  const originalFetch = globalThis.fetch;
  let called = false;
  globalThis.fetch = async () => { called = true; throw new Error("should not be called"); };
  try {
    const response = await worker.fetch(new Request("https://lab.test/api/chat", {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message: "  " })
    }));
    assert.equal(response.status, 400);
    assert.equal(called, false);
  } finally { globalThis.fetch = originalFetch; }
});

test("proxies chat requests with a fixed lab page path and no extra fields", async () => {
  const originalFetch = globalThis.fetch;
  let forwarded;
  globalThis.fetch = async request => {
    forwarded = { url: request.url, body: await request.json() };
    return Response.json({ answer: "اختبار ناجح" });
  };
  try {
    const response = await worker.fetch(new Request("https://lab.test/api/chat", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ message: "مرحبا", images: [], file_text: "", web_results: [], page_path: "/admin", ignored: "x" })
    }));
    assert.equal(response.status, 200);
    assert.equal(forwarded.url, "https://qubera-ai-lab.qubera.workers.dev/api/chat");
    assert.deepEqual(forwarded.body, { message: "مرحبا", images: [], file_text: "", web_results: [], page_path: "/lab" });
  } finally { globalThis.fetch = originalFetch; }
});

test("proxies health checks without caching", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async request => {
    assert.equal(request.url, "https://qubera-ai-lab.qubera.workers.dev/health");
    return Response.json({ status: "ok", model: "test-model" });
  };
  try {
    const response = await worker.fetch(new Request("https://lab.test/api/health"));
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal((await response.json()).status, "ok");
  } finally { globalThis.fetch = originalFetch; }
});
