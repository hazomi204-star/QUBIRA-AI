import test from "node:test";
import assert from "node:assert/strict";
import { searchPublicWeb } from "./web-search.js";

test("normalizes provider results and keeps only safe HTTP URLs", async () => {
  const fetchImpl = async () => new Response(JSON.stringify({ web: { results: [
    { title: "Example", url: "https://example.com/a", description: "A result" },
    { title: "Bad", url: "javascript:alert(1)", description: "Unsafe" }
  ] } }), { status: 200, headers: { "content-type": "application/json" } });
  const result = await searchPublicWeb({ query: "test", apiKey: "server-secret", fetchImpl });
  assert.equal(result.ok, true);
  assert.equal(result.results.length, 1);
  assert.equal(result.results[0].url, "https://example.com/a");
});
test("does not call provider when key is missing", async () => {
  let called = false;
  const result = await searchPublicWeb({ query: "test", fetchImpl: async () => { called = true; } });
  assert.equal(result.error, "search_provider_not_configured");
  assert.equal(called, false);
});
test("handles provider rate limits", async () => {
  const result = await searchPublicWeb({ query: "test", apiKey: "x", fetchImpl: async () => new Response("", { status: 429 }) });
  assert.equal(result.error, "search_rate_limited");
});
