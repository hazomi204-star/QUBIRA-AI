const ENDPOINT = "https://api.search.brave.com/res/v1/web/search";
const MAX_QUERY = 400;
const MAX_RESULTS = 8;

/** Server-side web search. Never call this from browser code or expose the API key. */
export async function searchPublicWeb({ query, apiKey, fetchImpl = fetch, count = 5, country = "NL", safesearch = "moderate" }) {
  const q = String(query ?? "").trim();
  if (!q) return { ok: false, error: "empty_query", results: [] };
  if (q.length > MAX_QUERY) return { ok: false, error: "query_too_long", results: [] };
  if (!apiKey || typeof apiKey !== "string") return { ok: false, error: "search_provider_not_configured", results: [] };
  const url = new URL(ENDPOINT);
  url.searchParams.set("q", q);
  url.searchParams.set("count", String(Math.min(MAX_RESULTS, Math.max(1, Number(count) || 5))));
  url.searchParams.set("country", String(country).slice(0, 2).toUpperCase());
  url.searchParams.set("safesearch", safesearch);
  try {
    const response = await fetchImpl(url, {
      headers: { Accept: "application/json", "X-Subscription-Token": apiKey }
    });
    if (!response.ok) return { ok: false, error: response.status === 429 ? "search_rate_limited" : "search_provider_error", results: [] };
    const body = await response.json();
    const results = (body?.web?.results ?? []).slice(0, MAX_RESULTS).map((item) => ({
      title: String(item.title ?? "").slice(0, 240),
      url: safeHttpUrl(item.url),
      description: String(item.description ?? "").slice(0, 900),
      age: String(item.age ?? "").slice(0, 80),
      source: String(item.profile?.long_name ?? item.profile?.name ?? "").slice(0, 120)
    })).filter((item) => item.title && item.url);
    return { ok: true, results, query: q };
  } catch {
    return { ok: false, error: "search_unavailable", results: [] };
  }
}
function safeHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
  } catch { return ""; }
}
