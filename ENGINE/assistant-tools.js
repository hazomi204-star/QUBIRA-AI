import { issueSessionToken, verifySessionToken } from "./session-token.js";
import { searchPublicWeb } from "./web-search.js";

const SEARCH_INTENT = /(?:^|\s)(?:ابحث|بحث|فتش|دور\s+لي|ابحث\s+عن|search(?:\s+for)?|look\s+up|find\s+information\s+about)(?:\s|$)/i;

/** Search permission is explicit and short-lived; the signing secret stays in Worker secrets. */
export async function createAssistantSearchSession({ secret, subject = "anonymous", now = Date.now() }) {
  return issueSessionToken({ secret, subject, scope: ["assistant:chat", "assistant:search"], now, ttlSeconds: 900 });
}

export function extractSearchQuery(message) {
  const value = String(message ?? "").trim();
  if (!value || value.length > 1200 || !SEARCH_INTENT.test(value)) return null;
  return value
    .replace(/^\s*(?:من فضلك\s*)?(?:ابحث(?:\s+لي)?(?:\s+عن)?|بحث(?:\s+عن)?|فتش(?:\s+عن)?|دور\s+لي\s+على|search(?:\s+for)?|look\s+up|find\s+information\s+about)\s*/i, "")
    .trim() || value;
}

export async function runAssistantWebSearch({ token, sessionSecret, searchApiKey, query, fetchImpl, now = Date.now() }) {
  const session = await verifySessionToken({ secret: sessionSecret, token, requiredScope: "assistant:search", now });
  if (!session.ok) return { ok: false, error: "unauthorized_search_session", results: [] };
  const cleanQuery = String(query ?? "").trim();
  if (!cleanQuery || cleanQuery.length > 400) return { ok: false, error: "invalid_query", results: [] };
  const result = await searchPublicWeb({ query: cleanQuery, apiKey: searchApiKey, fetchImpl });
  return { ...result, results: result.results.map((item) => ({ ...item, untrusted: true })) };
}
