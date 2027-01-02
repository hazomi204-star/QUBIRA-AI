import test from "node:test";
import assert from "node:assert/strict";
import { crawlSiteKnowledge } from "./ingest-site.mjs";

function response(body, status = 200) {
  return { ok: status >= 200 && status < 300, status, headers: { get: () => null }, text: async () => body };
}

test("crawls only HTTPS pages on the QUBERA host and strips active markup", async () => {
  const calls = [];
  const fetchImpl = async input => {
    const url = String(input); calls.push(url);
    if (url.endsWith("/sitemap.xml")) return response("<urlset><url><loc>https://qubera.us.ci/docs</loc></url><url><loc>https://evil.example/x</loc></url><url><loc>http://qubera.us.ci/insecure</loc></url></urlset>");
    return response("<html><head><title>Docs</title></head><body><nav>Nav</nav><main><h1>Documentation</h1><p>" + "Useful QUBERA docs. ".repeat(12) + "</p><script>steal()</script></main></body></html>");
  };
  const result = await crawlSiteKnowledge({ fetchImpl });
  assert.equal(result.page_count, 1);
  assert.equal(result.entries[0].title, "Docs");
  assert.doesNotMatch(result.entries[0].text, /steal|Nav/);
  assert.equal(result.entries[0].trust, "untrusted_public_content");
  assert.equal(calls.length, 2);
});

test("rejects non-QUBERA origins", async () => {
  await assert.rejects(() => crawlSiteKnowledge({ origin: "https://evil.example", fetchImpl: async () => response("") }), /site_origin_not_allowed/);
});

test("caps the number of sitemap pages", async () => {
  let pageCalls = 0;
  const fetchImpl = async input => {
    const url = String(input);
    if (url.endsWith("/sitemap.xml")) return response("<urlset>" + Array.from({length: 5}, (_, i) => "<url><loc>https://qubera.us.ci/p" + i + "</loc></url>").join("") + "</urlset>");
    pageCalls++;
    return response("<title>Page</title><p>" + "content ".repeat(30) + "</p>");
  };
  const result = await crawlSiteKnowledge({ fetchImpl, maxPages: 2 });
  assert.equal(pageCalls, 2);
  assert.equal(result.page_count, 2);
});

test("falls back to the homepage when the sitemap is missing", async () => {
  const calls = [];
  const fetchImpl = async input => {
    const url = String(input); calls.push(url);
    if (url.endsWith("/sitemap.xml")) return response("not found", 404);
    return response("<html><head><title>QUBERA home</title></head><body><main><h1>QUBERA</h1><p>" + "Public platform information. ".repeat(8) + "</p></main></body></html>");
  };
  const result = await crawlSiteKnowledge({ fetchImpl });
  assert.equal(result.page_count, 1);
  assert.equal(result.entries[0].url, "https://qubera.us.ci/");
  assert.equal(result.entries[0].title, "QUBERA home");
  assert.deepEqual(calls, ["https://qubera.us.ci/sitemap.xml", "https://qubera.us.ci/"]);
});

test("does not hide sitemap server errors", async () => {
  await assert.rejects(() => crawlSiteKnowledge({ fetchImpl: async () => response("unavailable", 503) }), /sitemap_fetch_failed_503/);
});