import test from "node:test";
import assert from "node:assert/strict";
import { issueSessionToken, verifySessionToken } from "./session-token.js";

const secret = "test-only-secret-that-is-long-enough-for-hmac-32";
test("issues and verifies a short-lived scoped token", async () => {
  const now = 1_900_000_000_000;
  const token = await issueSessionToken({ secret, subject: "visitor-1", scope: ["assistant:chat"], now });
  const result = await verifySessionToken({ secret, token, requiredScope: "assistant:chat", now: now + 1000 });
  assert.equal(result.ok, true);
  assert.equal(result.claims.sub, "visitor-1");
});
test("rejects expired, tampered and insufficient-scope tokens", async () => {
  const now = 1_900_000_000_000;
  const token = await issueSessionToken({ secret, scope: ["assistant:chat"], now, ttlSeconds: 60 });
  assert.equal((await verifySessionToken({ secret, token, now: now + 61_000 })).reason, "expired");
  assert.equal((await verifySessionToken({ secret, token: token + "x", now })).ok, false);
  assert.equal((await verifySessionToken({ secret, token, requiredScope: "assistant:admin", now })).reason, "insufficient_scope");
});
test("rejects weak signing secrets", async () => {
  await assert.rejects(() => issueSessionToken({ secret: "short" }), /session_secret_too_short/);
});
