import test from "node:test";
import assert from "node:assert/strict";
import { reviewQuberaDraft } from "./review-gate.js";

test("approves concise grounded answers", () => {
  assert.equal(reviewQuberaDraft({ answer: "افتح صفحة الأدوات داخل QUBERA." }).approved, true);
});

test("does not reject an uncited URL but reports a warning", () => {
  const result = reviewQuberaDraft({ answer: "افتح https://example.com", sources: [] });
  assert.equal(result.approved, true);
  assert.deepEqual(result.warnings, ["unsupported_external_url"]);
});

test("blocks possible credential disclosure", () => {
  const result = reviewQuberaDraft({ answer: "api_key=abcdefghijklmnop" });
  assert.deepEqual(result, { approved: false, reason: "possible_secret_disclosure" });
});

test("repairs empty and oversized drafts instead of rejecting", () => {
  assert.equal(reviewQuberaDraft({ answer: " " }).approved, true);
  const long = reviewQuberaDraft({ answer: "x".repeat(10), maxCharacters: 5 });
  assert.equal(long.approved, true);
  assert.equal(long.answer.length, 5);
});

test("allows a URL when it is in the retrieved source list", () => {
  const url = "https://qubera.us.ci/tools/";
  assert.equal(reviewQuberaDraft({ answer: url, sources: [{ url }] }).approved, true);
});
