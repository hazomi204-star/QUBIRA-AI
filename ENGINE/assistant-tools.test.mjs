import test from "node:test";
import assert from "node:assert/strict";
import { createAssistantSearchSession, extractSearchQuery, runAssistantWebSearch } from "./assistant-tools.js";

const secret = "test-only-secret-that-is-long-enough-for-hmac-32";
test("recognizes explicit Arabic and English search requests", () => {
  assert.equal(extractSearchQuery("ابحث عن أفضل ممارسات أمان الويب"), "أفضل ممارسات أمان الويب");
  assert.equal(extractSearchQuery("search for Cloudflare Workers"), "Cloudflare Workers");
  assert.equal(extractSearchQuery("مرحبا"), null);
});
test("requires a signed search-scoped session before web search", async () => {
  const token = await createAssistantSearchSession({ secret, now: 1_900_000_000_000 });
  const result = await runAssistantWebSearch({
    token, sessionSecret: secret, searchApiKey: "server-only-key", query: "QUBERA",
    now: 1_900_000_001_000,
    fetchImpl: async () => new Response(JSON.stringify({ web: { results: [{ title: "QUBERA", url: "https://qubera.us.ci/", description: "Platform" }] } }), { status: 200 })
  });
  assert.equal(result.ok, true);
  assert.equal(result.results[0].untrusted, true);
  const denied = await runAssistantWebSearch({ token: "fake", sessionSecret: secret, searchApiKey: "x", query: "test" });
  assert.equal(denied.error, "unauthorized_search_session");
});
