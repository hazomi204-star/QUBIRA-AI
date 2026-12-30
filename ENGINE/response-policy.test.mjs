import test from "node:test";
import assert from "node:assert/strict";
import { buildQuberaFallback, buildOutOfScopeGuidance } from "./response-policy.js";

test("returns a helpful Arabic fallback when evidence is missing", () => {
  const result = buildQuberaFallback({ language: "ar", query: "كيف أصلح الخطأ؟", reason: "insufficient_evidence" });
  assert.equal(result.status, "assisted_fallback");
  assert.equal(result.retryable, true);
  assert.match(result.answer, /لن أخمّن/);
  assert.match(result.answer, /خطوة/);
});

test("returns a helpful English fallback when the provider is unavailable", () => {
  const result = buildQuberaFallback({ language: "en", reason: "model_unavailable" });
  assert.match(result.answer, /not connected yet/);
  assert.match(result.answer, /next step/);
});

test("redirects unrelated requests without a dead-end refusal", () => {
  assert.match(buildOutOfScopeGuidance({ language: "ar" }), /أستطيع مساعدتك/);
  assert.match(buildOutOfScopeGuidance({ language: "en" }), /general questions/);
});
