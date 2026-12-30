const encoder = new TextEncoder();
const DEFAULT_TTL_SECONDS = 15 * 60;
const MAX_TTL_SECONDS = 60 * 60;

function toBase64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
function fromBase64Url(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(normalized + "=".repeat((4 - normalized.length % 4) % 4));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}
async function importKey(secret) {
  if (typeof secret !== "string" || secret.length < 32) throw new Error("session_secret_too_short");
  return crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}
async function signature(payload, key) {
  return toBase64Url(new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(payload))));
}

/** Creates an opaque, short-lived, signed session token. Secret must be a Worker secret. */
export async function issueSessionToken({ secret, subject = "anonymous", scope = ["assistant:chat"], now = Date.now(), ttlSeconds = DEFAULT_TTL_SECONDS }) {
  const ttl = Math.min(MAX_TTL_SECONDS, Math.max(60, Number(ttlSeconds) || DEFAULT_TTL_SECONDS));
  const claims = {
    iss: "qubera-ai",
    aud: "qubera-assistant",
    sub: String(subject).slice(0, 120),
    scope: [...new Set(scope.map(String))].slice(0, 12),
    iat: Math.floor(now / 1000),
    exp: Math.floor(now / 1000) + ttl,
    jti: toBase64Url(crypto.getRandomValues(new Uint8Array(18)))
  };
  const payload = toBase64Url(encoder.encode(JSON.stringify(claims)));
  const key = await importKey(secret);
  return payload + "." + await signature(payload, key);
}

/** Verifies signature, audience, issuer, expiry and optional required scope. */
export async function verifySessionToken({ secret, token, requiredScope, now = Date.now() }) {
  try {
    if (typeof token !== "string" || token.length > 4096) return { ok: false, reason: "invalid_token" };
    const parts = token.split(".");
    if (parts.length !== 2) return { ok: false, reason: "invalid_token" };
    const key = await importKey(secret);
    const valid = await crypto.subtle.verify("HMAC", key, fromBase64Url(parts[1]), encoder.encode(parts[0]));
    if (!valid) return { ok: false, reason: "invalid_signature" };
    const claims = JSON.parse(new TextDecoder().decode(fromBase64Url(parts[0])));
    const current = Math.floor(now / 1000);
    if (claims.iss !== "qubera-ai" || claims.aud !== "qubera-assistant") return { ok: false, reason: "invalid_audience" };
    if (!Number.isInteger(claims.exp) || claims.exp <= current) return { ok: false, reason: "expired" };
    if (claims.iat > current + 30 || claims.exp - claims.iat > MAX_TTL_SECONDS) return { ok: false, reason: "invalid_time" };
    if (requiredScope && !claims.scope?.includes(requiredScope)) return { ok: false, reason: "insufficient_scope" };
    return { ok: true, claims };
  } catch {
    return { ok: false, reason: "invalid_token" };
  }
}
