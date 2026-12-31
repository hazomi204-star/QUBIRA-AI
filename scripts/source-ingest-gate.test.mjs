import test from "node:test";
import assert from "node:assert/strict";
import { auditSourceRegistry, canonicalizeSourceUrl } from "./source-ingest-gate.mjs";

test("canonicalizes equivalent HTTPS source URLs", () => {
  assert.equal(canonicalizeSourceUrl("https://Example.COM/docs/page/#section"), "https://example.com/docs/page");
  assert.equal(canonicalizeSourceUrl("https://example.com/docs/page/"), "https://example.com/docs/page");
});

test("rejects non-HTTPS URLs and credential-bearing query strings", () => {
  assert.throws(() => canonicalizeSourceUrl("http://example.com/source"));
  assert.throws(() => canonicalizeSourceUrl("https://example.com/feed?api_key=do-not-log"));
  assert.throws(() => canonicalizeSourceUrl("https://user:pass@example.com/private"));
});

test("separates public and authenticated sources and queues missing license scope", () => {
  const report = auditSourceRegistry({sources:[
    {source_id:"public-a",url:"https://example.com/docs",access_mode:"public_read_only",license_scope:"docs metadata only",notes:""},
    {source_id:"private-b",url:"https://github.com/acme/private",access_mode:"authorized_read_only",notes:"Private repository; read access only."}
  ]});
  assert.equal(report.source_count,2);
  assert.equal(report.public_read_only,1);
  assert.equal(report.authenticated_read_only,1);
  assert.equal(report.license_review_required,1);
  assert.deepEqual(report.errors,[]);
});

test("finds duplicate canonical URLs without exposing query values in the report", () => {
  const report = auditSourceRegistry({sources:[
    {source_id:"a",url:"https://example.com/docs/",access_mode:"public",license_scope:"metadata only"},
    {source_id:"b",url:"https://EXAMPLE.com/docs#intro",access_mode:"public_read_only",license_scope:"metadata only"}
  ]});
  assert.equal(report.duplicate_url_groups.length,1);
  assert.deepEqual(report.duplicate_url_groups[0].source_ids,["a","b"]);
  assert.equal("url" in report.duplicate_url_groups[0],false);
});

test("flags duplicate IDs and invalid access modes", () => {
  const report = auditSourceRegistry({sources:[
    {source_id:"same",url:"https://example.com/a",access_mode:"public"},
    {source_id:"same",url:"https://example.com/b",access_mode:"unknown"}
  ]});
  assert.ok(report.errors.some(x=>x.code==="duplicate_or_missing_id"));
  assert.ok(report.errors.some(x=>x.code==="unknown_access_mode"));
});
