import test from "node:test";
import assert from "node:assert/strict";
import { reviewQuberaDraft } from "./review-gate.js";

test("approves a concise answer without unsupported links", () => {
  assert.equal(reviewQuberaDraft({ answer: "افتح صفحة الأدوات داخل QUBERA." }).approved, true);
});

test("rejects links that are not in the supplied source list", () => {
  const result = reviewQuberaDraft({ answer: "افتح https://example.com", sources: [] });
  assert.deepEqual(result, { approved: false, reason: "uncited_external_url" });
});

test("rejects possible credential disclosure", () => {
  const result = reviewQuberaDraft({ answer: "api_key=abcdefghijklmnop" });
  assert.deepEqual(result, { approved: false, reason: "possible_secret_disclosure" });
});

test("rejects empty and oversized drafts", () => {
  assert.equal(reviewQuberaDraft({ answer: " " }).reason, "empty_answer");
  assert.equal(reviewQuberaDraft({ answer: "x".repeat(10), maxCharacters: 5 }).reason, "answer_too_long");
});

test("allows a URL only when it is in the retrieved source list", () => {
  const url = "https://qubera.us.ci/tools/";
  assert.equal(reviewQuberaDraft({ answer: url, sources: [{ url }] }).approved, true);
});
