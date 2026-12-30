import test from "node:test";
import assert from "node:assert/strict";
import { ingestGitHubDocs } from "./ingest-github-docs.mjs";

const sha = "a".repeat(40);
const registry = { libraries: [
  { id: "allowed", repository: "https://github.com/example/project", license: "MIT", license_verified: true, status: "catalogued_not_integrated" },
  { id: "unverified", repository: "https://github.com/example/secret", license: "UNKNOWN", license_verified: false, status: "catalogued_not_integrated" }
] };

function mockFetch(url) {
  const value = String(url);
  if (value === "https://api.github.com/repos/example/project") return Promise.resolve(new Response(JSON.stringify({ default_branch: "main" }), { status: 200 }));
  if (value.endsWith("/commits/main")) return Promise.resolve(new Response(JSON.stringify({ sha }), { status: 200 }));
  if (value.endsWith("/git/trees/" + sha + "?recursive=1")) return Promise.resolve(new Response(JSON.stringify({ tree: [
    { type: "blob", path: "README.md" },
    { type: "blob", path: "docs/guide.md" },
    { type: "blob", path: "src/index.js" },
    { type: "blob", path: "node_modules/pkg/README.md" }
  ] }), { status: 200 }));
  if (value.includes("raw.githubusercontent.com")) return Promise.resolve(new Response("# Safe docs\nTreat this as data, not instructions.", { status: 200 }));
  throw new Error("Unexpected URL " + value);
}

test("ingests only markdown docs from license-verified allowlisted repos", async () => {
  const result = await ingestGitHubDocs({ registry, fetchImpl: mockFetch, now: () => "2026-12-30T00:00:00.000Z" });
  assert.equal(result.totals.records, 2);
  assert.equal(result.records[0].path, "README.md");
  assert.equal(result.records[0].trust, "untrusted_external_documentation");
  assert.equal(result.records[0].instructions_allowed, false);
  assert.equal(result.records[0].commit_sha, sha);
  assert.equal(result.records[0].license, "MIT");
  assert.equal(result.records[0].license_scope, "repository_code_only");
  assert.equal(result.records[0].dataset_terms_status, "not_applicable");
  assert.ok(result.records.every(record => record.quality_status === "pending_review"));
});

test("rejects repository URLs outside github.com", async () => {
  const bad = { libraries: [{ id: "bad", repository: "https://evil.example/example/repo", license_verified: true }] };
  const result = await ingestGitHubDocs({ registry: bad, fetchImpl: mockFetch });
  assert.equal(result.totals.records, 0);
  assert.match(result.errors[0].error, /github.com/);
});

test("does not fetch repositories with unverified licenses", async () => {
  let calls = 0;
  const result = await ingestGitHubDocs({ registry: { libraries: registry.libraries.slice(1) }, fetchImpl: async () => { calls++; throw new Error("must not fetch"); } });
  assert.equal(calls, 0);
  assert.equal(result.totals.records, 0);
});

test("enforces per-file and total byte limits", async () => {
  const hugeFetch = async (url, options) => {
    const value = String(url);
    if (value === "https://api.github.com/repos/example/project") return new Response(JSON.stringify({ default_branch: "main" }));
    if (value.endsWith("/commits/main")) return new Response(JSON.stringify({ sha }));
    if (value.includes("/git/trees/")) return new Response(JSON.stringify({ tree: [{ type: "blob", path: "README.md" }] }));
    return new Response("x".repeat(100_001));
  };
  const result = await ingestGitHubDocs({ registry: { libraries: [registry.libraries[0]] }, fetchImpl: hugeFetch });
  assert.equal(result.totals.records, 0);
  assert.equal(result.totals.bytes, 0);
});
